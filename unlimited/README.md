# UnlimitedSMP connection preview

This is a separate status page and transport for Stellar Bloom. The 26.2 production runtime is unchanged. No 1.12.2 runtime is bundled. Join buttons stay hidden until an editable game is attached.

Build the standalone preview from the repository root with `node scripts/build-status-preview.js status.html`. Run `node --test tests/unlimited.test.js` to test the connection policy. The page opens one status connection per route and does not poll. Refresh reuses results for 31 seconds. The browser lock and local cache cover only this browser profile on the same origin. Separate devices on shared Wi-Fi can still hit the server limit.

## Integration contract

Import `attachClient` from list.mjs with the list DOM mounted. Supply a game implementation with protocol 340, history(text) and begin(options). The latter must provide receive(frame) and release(). Handshake and play packet encoding and decoding belong to the game. Route all network sends through options.send and notify options.joined when the lobby is entered. Deliver the full formatted server refusal or kick as plain text including URLs synchronously to options.refused or options.kicked before the socket closes. Never reconnect independently. Disconnect reports remain in the tab for at most eight events.

Use options.recordChat as the sole outgoing history sink. Do not log outgoing commands or store credentials in the game. Disable auto-login, login prompts, saved-server pingers, alternate server discovery, redirects and resource pack waits. The supplied compiled HTML contains AutoLogin and an independent server directory. It was excluded because its internal save and login paths could not be verified against those requirements.

The game integration still needs HTTPS testing with a new and returning player per route and a 30-minute session including a background interval. The status page and simulated transport checks do not establish gameplay compatibility.
