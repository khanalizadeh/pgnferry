(async () => {
  const shareSelector = [
    '[data-cy="sidebar-share-icon"]',
    '[data-cy="analysis-secondary-controls-menu-open-share"]',
    'button[aria-label="Share"]',
    'button.share-button-component',
    '#shareMenuButton'
  ].join(", ");
  const pgnPanel = "#tabpanel-pgn, .share-menu-tab-pgn-component";
  const shareDialog = 'dialog, [role="dialog"], .share-menu-content, .share-menu-component';
  const tabSelector = 'button, [role="tab"], .share-menu-tab-selector-tab, .board-tab-item-underlined-component';
  const resultDialogSelector = [
    '[data-cy="game-over-modal"]',
    '[data-cy="game-result-modal"]',
    '.game-over-modal-component',
    '.modal-game-over-component',
    '.game-over-modal-content'
  ].join(", ");
  const gameKey = url => {
    const game = url.pathname.match(/\/game\/(live|daily)\/(\d+)(?:\/|$)/);
    if (game) return game[1] + "/" + game[2];
    const liveId = new URLSearchParams(url.hash.slice(1)).get("g");
    return liveId ? "live/" + liveId : url.pathname;
  };
  const sourceGame = gameKey(new URL(location.href));
  const sameGame = () => gameKey(new URL(location.href)) === sourceGame;

  async function waitFor(read) {
    for (let attempt = 0; attempt < 30 && sameGame(); attempt++) {
      const value = read();
      if (value) return value;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return null;
  }

  const visible = element => element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible";
  const findPgnTab = () => {
    const button = [...document.querySelectorAll('button[id="tab-pgn"][aria-controls="tabpanel-pgn"]')]
      .find(element => visible(element) && !element.disabled);
    if (button) return button;

    return [...document.querySelectorAll(tabSelector)].find(element =>
      visible(element) &&
      element.textContent.trim() === "PGN" &&
      (element.matches(".share-menu-tab-selector-tab, .board-tab-item-underlined-component") ||
        element.closest(shareDialog))
    );
  };
  const findPgnPanel = () => [...document.querySelectorAll(pgnPanel)].find(visible);

  if (!readPgn()) {
    let tab = findPgnTab();
    if (!tab) {
      const result = [...document.querySelectorAll(resultDialogSelector)].find(visible);
      if (result) {
        const dialog = result.closest('dialog, [role="dialog"]') ?? result;
        const close = [...dialog.querySelectorAll(
          '.game-over-modal-header-close, [data-cy="close-board-modal"], ' +
          '[data-cy="modal-close-button"], .cc-close-button-component, button[aria-label="Close"]'
        )].find(visible);
        if (!close) return null;
        close.click();
        const closed = await waitFor(() => !result.isConnected || !visible(result));
        if (!closed) return null;
      }
      const share = await waitFor(() => [...document.querySelectorAll(shareSelector)].find(visible));
      if (!share || !sameGame()) return null;
      share.click();
      tab = await waitFor(findPgnTab);
    }
    if (tab && sameGame() && tab.getAttribute("aria-selected") !== "true") tab.click();
  }

  const pgn = await waitFor(readPgn);
  if (pgn) return { pgn, url: location.href };
  if (!sameGame()) return { error: "The game changed during export. Click PGNFerry again on the finished game." };
  return null;

  function readPgn() {
    const panel = findPgnPanel() ?? findPgnTab()?.closest(shareDialog);
    const fields = panel?.querySelectorAll('textarea, input, pre, code, [contenteditable="true"]') ?? [];
    for (const field of fields) {
      if (!visible(field)) continue;
      const text = (field.value ?? field.textContent).trim();
      if (/^\[Result "[^"]+"\]/m.test(text)) return text;
    }
    return null;
  }
})();
