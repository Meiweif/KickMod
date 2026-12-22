# Testing the KickMod chat badge and nickname color on one PC

The presence server (`scripts/badge-server.js`) lists users who share a badge or nickname color on a channel. It cannot identify everyone running KickMod. Both badge switches and custom color start off in both fresh-install profiles.

For a local test, use a separate unpacked copy. Set `BADGE_SERVER_URL` there to `http://127.0.0.1:3847` and add `http://127.0.0.1:3847/*` to its manifest's `host_permissions`. The unmodified release uses the production service. For automated loopback tests without live accounts, run `node --test scripts/test-privacy.cjs` instead.

1. Start the server and leave the window open (needs Node.js; run from the project folder).
   If a server from an older version is still running, stop it with Ctrl+C first: its answers are
   in the old format and are ignored.

   ```powershell
   node scripts/badge-server.js
   ```

2. Prepare two separate Chrome or Edge profiles. In each browser profile
   - Open `chrome://extensions` or `edge://extensions`, turn on Developer mode and load the unpacked test copy.
   - Refresh open Kick tabs and sign in with a different test account.
   - Enable "Show my badge" and "Show others' badges".

3. Open the same channel (`kick.com/<channel>`) in both. Check `http://127.0.0.1:3847/users?channel=<channel>` for the two active reports. An opted-out username should be absent.

4. Send a chat message from account A. Account B sees the `K` badge left of A's name, and the other way round.
   To test colors, switch on "Custom nickname color" in A's popup and pick one.
   Presence normally refreshes about every 15 seconds. Background tabs or network errors can delay updates.

Your own badge and color show from your popup settings even without the server, so check the
**other** account's name to confirm that syncing works.

## If a badge is missing

- If a name is missing, check the test endpoint, sharing settings, sign-in and the account button on Kick. The privacy filter skips opted-out names.
- Server started after the browser: wait up to 30 seconds.
- A's popup switch "Show my badge" is off: others do not see A's badge.
- B's popup switch "Show others' badges" is off: B sees nobody else's badge or color.
- Presence expires 90 seconds after the last update. A typing report expires after 4 seconds. Lookups and the scheduled 10-second cleanup remove expired entries. Physical removal may occur later than expiry.

## Production

The release build talks to `https://api.kickmod.dev` (`BADGE_SERVER_URL` in `lib/constants.js`, allowed in
`manifest.json`). `scripts/badge-server.js` listens on `127.0.0.1:3847` behind Nginx and trusts
`CF-Connecting-IP` / `X-Real-IP` only from that local proxy. The server trusts the username it is
told, so badges are cosmetic only.
