# Who’s Available

Use the repository guidelines in the parent directory. These app-specific details supersede the earlier description of storage and tests.

## Run and verify

- Run `npm start` from this directory. Express serves `public/` directly, with no build step. Keep the existing CommonJS and vanilla browser JavaScript conventions.
- For an isolated test, run `ELECTRON=1 PORT=3127 STORAGE_DIR=/tmp/available-test node server.js`. With Node 22 or newer, run `node scripts/smoke-test.js http://localhost:3127` in another terminal. This checks anonymous viewing, room isolation, malformed payloads, extension, stop, reconnect and actual expiry.
- Run `node --test scripts/calendar-test.js` for synthetic Calendar checks. Use simulated Google responses to test single-use posting, cancellation, room switching, and overlap links without personal data.
- Also check the phone layout and both WhatsApp drafts. Use dummy contacts and stop before sending. Check a second tab sees the live card and that changing rooms clears the card and uses separate contacts.
- Use a running Node server behind HTTPS for deployment. The templates under `deploy/` support the `/available/` prefix. Verify health, WebSocket updates, and the room URL in the generated manifest after each deployment.

## Storage and privacy

- Run `node scripts/slack-test.js` locally for the optional signed slash command. Check the room summary with and without display-name consent. Keep channel selection manual in workspace-linked rooms.

- Availability stays in memory. Disconnect removes a card unless the person opts into `keep-visible` until expiry. Keep reconnect keys out of public responses, storage and logs.
- SQLite in `db.js` stores prompts and responses. Audio is stored on disk. Preserve the database and uploads under `STORAGE_DIR` across releases. Only add persistence with opt-in and disclosure.
- Room links grant no authentication. Keep contacts scoped to the correct room, escape user input, and cap values. See [README](README.md) and [project review](PROJECT_REVIEW.md).
