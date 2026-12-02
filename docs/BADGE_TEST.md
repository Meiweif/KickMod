# Testing the KickMod chat badge and nickname color on one PC

The "K" badge and nickname colors show for people who are running KickMod on the same channel.
"Who is running KickMod" is answered by a small presence server (`scripts/badge-server.js`).

1. Start the server and leave the window open (needs Node.js; run from the project folder).
   If a server from an older version is still running, stop it with Ctrl+C first: its answers are
   in the old format and are ignored.

   ```powershell
   node scripts/badge-server.js
   ```

2. Prepare two browsers or two Chrome profiles (Chrome, Edge, Brave). In each:
   - open `chrome://extensions` (`edge://extensions`), turn on Developer mode, "Load unpacked" the project folder
     (or press Reload if it is already there), then refresh open Kick tabs;
   - sign in to Kick with a **different** account.

3. Open the same channel (`kick.com/<channel>`) in both. The server prints nothing per account; to confirm
   both accounts are registered, open `http://127.0.0.1:3847/users?channel=<channel>` in a browser. It lists
   every KickMod user currently on that channel.

4. Send a chat message from account A. Account B sees the `K` badge left of A's name, and the other way round.
   To test colors, switch on "Custom nickname color" in A's popup and pick one.
   Changes from the other browser can take up to 15 seconds to appear.

Your own badge and color show from your popup settings even without the server, so check the
**other** account's name to confirm that syncing works.

## If a badge is missing

- Name missing from `/users?channel=<channel>`: that browser is not signed in, or the avatar in Kick's top bar was not found.
- Server started after the browser: wait up to 30 seconds.
- A's popup switch "Show my badge" is off: others do not see A's badge.
- B's popup switch "Show others' badges" is off: B sees nobody else's badge or color.
- A closed tab stays listed for up to 90 seconds.

## Production

The release build talks to `https://api.kickmod.dev` (`BADGE_SERVER_URL` in `lib/constants.js`, allowed in
`manifest.json`). `scripts/badge-server.js` listens on `127.0.0.1:3847` behind Nginx and trusts
`CF-Connecting-IP` / `X-Real-IP` only from that local proxy. To test against your own PC instead, run the
server and temporarily point `BADGE_SERVER_URL` at `http://localhost:3847` (and add that origin to
`host_permissions`); revert both before building the store ZIP. The server trusts the username it is
told, so badges are cosmetic only.
