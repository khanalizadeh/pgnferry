let exporting = false;

function isFinishedPgn(pgn) {
  const result = pgn?.match(/^\[Result "(1-0|0-1|1\/2-1\/2)"\]/m)?.[1];
  return Boolean(result && pgn.trimEnd().endsWith(" " + result));
}

function showImportSuccess(sourceUrl, studyName, switched) {
  if (location.href !== sourceUrl) return;

  const pgnPanel = [...document.querySelectorAll(".share-menu-tab-pgn-component")]
    .find(element => element.getClientRects().length > 0);
  const pgnTab = [...document.querySelectorAll('dialog button, [role="dialog"] button, .share-menu-tab-selector-tab')]
    .find(element => element.getClientRects().length > 0 && element.textContent.trim() === "PGN");
  const panel = pgnPanel ?? pgnTab;
  const dialog = panel?.closest('dialog, [role="dialog"], .share-menu-component');
  const closeButton = dialog?.querySelector(
    'button[aria-label="Close"], button[aria-label="Close dialog"], button[title="Close"], button[class*="close"], [data-cy="modal-close"]'
  );
  if (closeButton) {
    closeButton.click();
  } else if (dialog instanceof HTMLDialogElement && dialog.open) {
    dialog.requestClose();
  }

  document.querySelector("#pgnferry-import-status")?.remove();
  const notice = document.createElement("div");
  notice.id = "pgnferry-import-status";
  notice.setAttribute("role", "status");
  notice.style.cssText = "position:fixed;top:20px;right:20px;z-index:2147483647;" +
    "background:#183a26;color:#fff;padding:12px 16px;border-radius:8px;" +
    "font:600 14px system-ui;box-shadow:0 4px 16px #0005;pointer-events:none";
  document.body.append(notice);
  notice.textContent = switched
    ? "Study full. Switched to a new study: " + studyName
    : studyName
      ? "Game imported into new study: " + studyName
      : "Game imported into your Lichess study";
  setTimeout(() => notice.remove(), 3500);
}

async function setStatus(tabId, badge, title) {
  await browser.action.setBadgeText({ tabId, text: badge });
  await browser.action.setTitle({ tabId, title });
}

async function postToLichess(path, token, fields) {
  const response = await fetch("https://lichess.org/api/study" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: new URLSearchParams(fields),
    credentials: "omit",
    redirect: "error"
  });
  if ([401, 403, 404].includes(response.status)) {
    throw new Error("Check the study URL and the study write permission on your Lichess token.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error("Lichess request failed (HTTP " + response.status + ").");
  }
  return data;
}

async function getStudyName(settings) {
  if (settings.studyName?.id === settings.studyId && settings.studyName.name) {
    return settings.studyName.name;
  }
  const options = {
    headers: { Authorization: "Bearer " + settings.token },
    credentials: "omit",
    redirect: "error"
  };
  const account = await fetch("https://lichess.org/api/account", options);
  if (!account.ok) throw new Error("Could not read the Lichess account. Check your API token.");
  const { username } = await account.json();
  const studies = await fetch("https://lichess.org/api/study/by/" + encodeURIComponent(username), options);
  if (studies.ok) {
    for (const line of (await studies.text()).split("\n")) {
      if (!line.trim()) continue;
      const study = JSON.parse(line);
      if (study.id === settings.studyId && study.name) return study.name;
    }
  }
  throw new Error("Could not read the full study's name. Add study read permission or enter its name in PGNFerry Settings.");
}

async function createStudy(settings, name) {
  const study = await postToLichess("", settings.token, {
    name,
    visibility: settings.visibility === "unlisted" ? "unlisted" : "private",
    computer: "member",
    explorer: "member",
    cloneable: "owner",
    shareable: "member",
    chat: "member"
  });
  if (!/^[a-zA-Z0-9]{8}$/.test(study?.id ?? "")) {
    throw new Error("Lichess did not return a study ID. Check My Studies before retrying.");
  }
  // Save the destination before importing so a retry can reuse the new study.
  await browser.storage.local.set({
    studyId: study.id,
    studyName: { id: study.id, name }
  });
  return { id: study.id, name };
}

browser.action.onClicked.addListener(async tab => {
  if (exporting) return;
  exporting = true;

  try {
    const settings = await browser.storage.local.get(["studyId", "token", "visibility", "studyName"]);
    if (!settings.token) {
      await browser.runtime.openOptionsPage();
      return;
    }

    if (!/^https:\/\/(?:www\.)?chess\.com\/(?:[a-z-]+\/)?(?:game\/(?:live|daily)\/\d+|analysis\/game\/(?:live|daily)\/\d+|(?:live|play\/online)\/?(?:[?#]|$))/i.test(tab.url ?? "")) {
      throw new Error("Open a finished Chess.com game first.");
    }

    await setStatus(tab.id, "...", "PGNFerry is reading the game PGN");
    const [{ result }] = await browser.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["chesscom.js"]
    });
    if (result?.error) throw new Error(result.error);
    const pgn = result?.pgn;
    if (!isFinishedPgn(pgn)) {
      throw new Error("No finished PGN found. Open the finished game's Analysis page and try again.");
    }

    await setStatus(tab.id, "...", "PGNFerry is importing the game");
    let study = settings.studyId ? { id: settings.studyId } : await createStudy(settings, "chess.com games");
    let switched = false;
    let imported = await postToLichess("/" + study.id + "/import-pgn", settings.token, {
      pgn,
      initial: String(Boolean(study.name))
    });
    if (settings.studyId && !imported?.chapters?.length &&
        /^too many chapters[.!]?$/i.test(imported?.error?.trim() ?? "")) {
      study = await createStudy(settings, await getStudyName(settings));
      switched = true;
      imported = await postToLichess("/" + study.id + "/import-pgn", settings.token, { pgn, initial: "true" });
    }
    if (!imported?.chapters?.length) {
      throw new Error(imported?.error || "Lichess did not confirm that it created a chapter.");
    }

    await setStatus(tab.id, "OK", "Game imported into your Lichess study");
    await browser.scripting.executeScript({
      target: { tabId: tab.id },
      func: showImportSuccess,
      args: [result.url, study.name ?? null, switched]
    }).catch(() => {});
  } catch (error) {
    await setStatus(tab.id, "!", error.message).catch(() => {});
  } finally {
    exporting = false;
  }
});
