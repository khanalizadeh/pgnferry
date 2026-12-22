# PGNFerry

Ferry your finished Chess.com game into your Lichess study in one click.

## Set up Lichess

1. Sign in to [Lichess](https://lichess.org/) with the account that will own the study.
2. Open [New personal API access token](https://lichess.org/account/oauth/token/create). Give the token a recognizable name and select study write permission (`study:write`). If you will supply an existing study URL and want PGNFerry to look up the study name, also select study read permission (`study:read`).
3. Create the token and paste it into PGNFerry's settings. Treat it like a password and keep it out of the repository.
4. Choose **Private** or **Unlisted** for new studies. Private studies are visible to study members. Anyone with the link can view an unlisted study.
5. To start with an existing study, copy its URL from [Lichess Studies](https://lichess.org/study) into PGNFerry's settings. Leave the URL blank to create a study on the first export. Save your settings.

If you leave the URL blank, PGNFerry calls each new study **chess.com games**. If you supply a study URL, PGNFerry reuses that study's name when it fills up. With a write-only token, enter the existing study's name in Settings to let PGNFerry reuse it.

When Lichess reports that the current study is full, PGNFerry creates another study with the same name, imports the game there, and saves it as the destination for future exports. A brief message on Chess.com confirms the switch.

[Chess.com PGN export guide](https://support.chess.com/en/articles/8705305-how-do-i-get-a-pgn-of-my-game) · [Lichess study import API](https://lichess.org/api#tag/Studies/operation/apiStudyImportPGN)


## Load the Firefox prototype

1. Open Firefox and enter `about:debugging#/runtime/this-firefox` in the address bar.
2. Select **Load Temporary Add-on** and open `extension/manifest.json`.
3. Click the PGNFerry toolbar button to open its settings. Follow the Lichess setup above.
4. Open a finished Chess.com game with a **Share** control. Click PGNFerry once. **OK** indicates a successful import. For **!**, hover over the icon for details. If the PGN is unavailable, try the finished game's Analysis page.

The prototype reads the PGN from Chess.com's Share dialog. It requires a completed result before sending anything to Lichess. Firefox removes temporary add-ons when it restarts.
