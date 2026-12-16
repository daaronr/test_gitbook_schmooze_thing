# Project review

## Product judgment

The useful core is a temporary invitation to talk, attached to a group that already communicates somewhere. A room becomes valuable when people can find it again and act on a card. Measure actual conversations and repeat use in the next trial.

**My recommendation is to start with WhatsApp.** A pinned link helps a group return. A second, time-limited invitation gives people a reason to look right now. Try it with one existing group during a time they are likely to overlap. Ask whether anyone started a conversation they otherwise would have missed, and whether anyone posted again without prompting. A visit or a button tap alone is weak evidence.

The phone is the hard case. Switching from the board to a chat can disconnect the browser. An optional setting now keeps the card visible after disconnect until its deadline. Only the original tab holds the reconnect key. Closing the tab can leave a card visible until expiry, so the default remains removal on disconnect.

## Findings addressed

- Visitors could not receive a live roster without a name. Anonymous browsing now receives live snapshots.
- Switching rooms left sockets subscribed to the previous room and could leave an old roster entry. The server now leaves the old room and removes the entry. The client clears old content and availability, and ignores stale room fetch results.
- A lost connection could leave a misleading availability banner. The board now distinguishes a lost connection from an empty room. Offline publish and extend actions are blocked.
- Response broadcasts contained one topic’s responses while the client replaced its entire list. Broadcasts now contain the room’s full response list.
- Contact records now have known types and bounded string values. Null availability payloads are ignored.
- The service worker could cache uploaded audio or third-party content. Uploads and other origins now bypass caching. Cache cleanup is limited to this app.
- Documentation incorrectly described an in-memory-only app despite SQLite persistence. Storage and retention are now documented.
- Saved contacts are scoped by room. People re-enter contacts from older versions because their intended room is uncertain. Switching rooms also clears conversation notes and pending audio.
- A one-second redraw used to replace every card, which could interrupt keyboard navigation. The countdown now updates in place.

## Priorities for subsequent work

1. **Access and ownership before confidential use.** Rooms are names, not permissions. REST mutation endpoints and uploaded files have no authentication; any participant can mark another person busy. A secure team edition needs membership and ownership across sockets, REST, uploads, and deletion. A browser-only password prompt would not solve this.
2. **Discoverability and notifications.** Start with pinned invitations. If people miss useful windows, design one opt-in integration for the trial group’s actual channel, with expiry, quiet hours, and rate limits. Avoid broadcasting contact details by default.
3. **Upload lifecycle.** Add validation, quotas, ownership, and file deletion before expanding voice usage. Recording and upload limits should agree. Audio responses currently have no transcription or text alternative.
4. **Desktop packaging.** Electron tray actions refer to obsolete `minutes` and `goBtn` elements; the build list omits `db.js`. Process startup and native SQLite packaging need a packaged-app test. Use the browser for the trial.
5. **Phone trial.** Check installation on physical iOS and Android devices. Try a real WhatsApp handoff, switching apps, locking the phone and returning to the original tab. Check the microphone permission flow before relying on voice clips.

## Release checks

Use the [local and hosted smoke checks](README.md#run-locally) for the server protocol, room isolation, reconnects and expiry. Test the invitation and the live draft separately. Neither should include the poster’s name, contact value or note automatically. Verify the new room is empty and prompts for its own contact details. Test the public URL from outside the host after routing changes. A healthy local Node service alone does not show that a phone can reach the board.
