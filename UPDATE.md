# Update

Chrome **unpacked** extensions do not auto-update. Chrome does not let JavaScript install or replace an unpacked extension; the folder you loaded stays where it is.

## Manual update

1. Download the latest `shopee-live-capture-<version>.zip` from Releases.
2. Extract it to a **new** folder, e.g. `.../shopee-live-capture-0.2.1`.
3. Open `chrome://extensions`.
4. Remove the old unpacked extension (or keep it and load the new folder as a separate extension — not recommended; use one).
5. Click **Load unpacked** → select the new folder (the one containing `manifest.json`).
6. Reload the extension, then hard-refresh the Shopee tab (`Ctrl+Shift+R`).
7. Open the popup and confirm the version shown is the new one.

## True auto-update

Only a store listing can auto-update an installed extension (Chrome Web Store). It requires a developer account and review. A GitHub release is for manual download/reload; it is not a store update.

If you need auto-update without the store, that requires enterprise policy / a self-hosted update feed and a signed `.crx`; that is a different deployment path and is not what this README assumes.