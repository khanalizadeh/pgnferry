const study = document.querySelector("#study");
const studyName = document.querySelector("#study-name");
const token = document.querySelector("#token");
const visibility = document.querySelector("#visibility");
const status = document.querySelector("#status");
const form = document.querySelector("form");

async function loadSettings() {
  const settings = await browser.storage.local.get(["studyId", "token", "visibility", "studyName"]);
  if (settings.studyId) study.value = "https://lichess.org/study/" + settings.studyId;
  if (settings.studyName?.id === settings.studyId && settings.studyName?.name) {
    studyName.placeholder = settings.studyName.name;
  }
  token.value = settings.token ?? "";
  visibility.value = settings.visibility === "unlisted" ? "unlisted" : "private";
}

loadSettings().catch(() => {
  status.textContent = "Could not load your saved settings.";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const studyUrl = study.value.trim();
  const match = studyUrl.match(/^https:\/\/lichess\.org\/study\/([a-zA-Z0-9]{8})(?:\/[a-zA-Z0-9]{8})?\/?(?:[?#].*)?$/);
  if ((studyUrl && !match) || !token.value.trim()) {
    status.textContent = "Enter a Lichess API token and a valid study URL, or leave the URL blank.";
    return;
  }
  try {
    await browser.storage.local.set({
      studyId: match?.[1] ?? "",
      token: token.value.trim(),
      visibility: visibility.value,
      ...(match && studyName.value.trim()
        ? { studyName: { id: match[1], name: studyName.value.trim() } }
        : {})
    });
    status.textContent = "Saved. The toolbar button is ready to use on a finished game.";
  } catch {
    status.textContent = "Could not save your settings.";
  }
});
