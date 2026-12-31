# Who’s Available

[Open Who’s Available](https://api.unjournal.org/available/) · [Phone and WhatsApp walkthrough](https://api.unjournal.org/available/walkthrough.html)

A shared board for the moments when a conversation would be useful and you have time for one. Say what you’re up for, leave a way to reach you, and appear briefly in your group’s room. Conversations happen in the tools you already use.

Use it for informal team office hours, research collaborations, project check-ins, coworking, or catching up with friends. Optional voice prompts let the same group continue a discussion when people don’t overlap.

## Start a WhatsApp group trial

1. Open the app and choose **New room**. Give the group a short, non-sensitive label. Keep the generated link for future conversations.
2. Choose **Invite via WhatsApp**. Review the draft, open WhatsApp, choose your group and send it there. Pin the link. People can browse without signing up or sharing their number.
3. When you have time, tap **Quick hello**. Enter your name and choose how to be reached. For WhatsApp, enter a number with + and the country code, or paste a wa.me link. Everyone who can open the room can see the contacts you post. A meeting link works if you prefer to keep your number off the board.
4. Tap **Tell my group** for a draft with your end time and a link straight to the board. It leaves out your phone number and conversation note. To keep your card up while using WhatsApp, check **Keep my card visible** before switching apps. Use the original tab to stop early. If you close or reload it, you may have to wait for expiry.
5. Tap a contact on a card to start a conversation. Mark someone busy only once you’ve connected. **Add 10 min** extends your window and **Stop sharing** ends it. Messages already sent in WhatsApp stay there.

For example, pin one link for informal team office hours, another for a research collaboration, and another for friends. Use separate rooms for groups who should see different contact details. The app remembers your display name across rooms and keeps saved contacts separate. The first time you use this version, re-enter the contacts you want in each room.

## Google Calendar

Open **Google Calendar** above the conversation choices. The live board only shows people who are available now.

**Check free time** checks the next 65 minutes. Use the suggested visibility for your next post or choose a shorter one. For five minutes the board warns before a post or extension would leave your checked window. You can override the warning. Changes to your schedule require a new check.

**Include other calendars** accepts IDs from Google Calendar → Settings → Integrate calendar. Your primary calendar and any work or personal calendars you add block time. The Google account you choose must have access to all of them. To combine accounts, first share free/busy access with that account. An unreadable calendar stops the check.

For regular drop-in hours, create a separate **Who’s Available** calendar in Google. Add an event marked Busy for each window when you welcome a chat. Enter its ID in the separate chat field. Only time within those events qualifies, and commitments on your other calendars take priority. Leave the field blank to use all free time.

Choose **Remember these calendar IDs** to reuse the IDs on this browser across rooms. The calendar IDs stay on the device. Uncheck to forget them. Use **Set a chat window in Google Calendar** to draft a one-off or recurring Busy block. Check the target calendar, add a reminder and save. The draft includes this room’s link, so keep it private. At the reminder, follow the link and approve a Quick hello. The app checks the whole chat calendar, so a window is eligible in any room you approve. It cannot launch itself from a closed browser.

**Offer a Quick hello automatically** lets you approve a single post. Add a name and contact first. Review your card details after Google authorization. The tab checks immediately and then once a minute for up to 45 minutes while visible. As soon as five minutes are open, it posts for your selected visibility, capped at 15 minutes and the end of the opening. Cancel the wait, switch tabs, disconnect, switch rooms or post manually to stop waiting. Once posted, the ordinary card timer takes over. A later calendar change won’t remove the card. Use **Stop sharing** to end it early.

**Compare times with someone** opens [a separate page](public/overlap.html). Choose 15-minute slots in the next 24 hours. Optionally filter with Google first. Send the link directly. Each recipient can narrow the list and forward a new link. For a group, pass the latest link from person to person. Separate replies don't merge. Times display in each viewer's time zone. The selected slots are in the URL fragment, which the browser omits from HTTP requests. Anyone who gets a link can read or forward the times. Links are snapshots, can't be revoked and may remain in history. No room link or identity is attached.

Checking and comparing times never reserve an event. **Plan a room chat** still opens an editable Google event draft with the room link. Anyone who can read that link can join.

The board server receives no Google token, calendar IDs or busy lists. Google sign-in loads when you open the calendar controls on a configured host. The page keeps the token in memory during the request or automatic wait. **Clear check** discards the result and cancels the wait. Switching rooms clears unsaved calendar IDs. Manage permissions in [Google Account connections](https://myaccount.google.com/connections).

## Share in Slack

Use **Invite via Slack** to invite colleagues. For an offer with an end time, post a card and choose **Tell my group → Slack**. Choose **Copy for Slack**, open Slack, pick a channel or DM, paste and review. The draft omits contacts, notes and Slack destinations. Anyone who follows the link can see the board, including the contacts on live cards. The app never posts a message on your behalf.

For a workspace-linked room, open your Slack profile, select **More → Copy member ID**, then paste the ID as your contact. Slack’s app can use that ID to open a DM. A [Slack profile link](https://slack.com/help/articles/360003827751-Create-a-link-to-a-members-profile-) also works. Use a profile link if your audience includes people without the Slack app.

## Ask an AI assistant

Open **Ask Dot or another AI assistant** in your room. Choose a live check, a short chat or a Slack draft. Copy the request into a browser-capable assistant. The request includes a link to the full board. Use only rooms you are comfortable sharing with your assistant.

For custom integrations, `GET /api/availability?room=example` returns a single snapshot of active posts. On the hosted app, [try the public demo summary](https://api.unjournal.org/available/api/availability?room=main). The response contains a UTC timestamp, a count and cards with modes, suggested minutes, UTC expiry and optionally a display name. Names are unverified data. No contacts, notes, audio, workspace IDs or reconnect keys are returned by this endpoint. A zero count means no current cards for that exact room. A network failure leaves availability unknown.

In browsers exposing WebMCP, the page also offers `get_room_availability` with no arguments, scoped to the current room. No agent account or additional service is required. These lookups are read-only. They cannot publish a card or contact anyone.

## On your phone

Open the room in Safari on iPhone or iPad and choose Share → Add to Home Screen. In Chrome on Android, use Install app or Add to Home screen. You can also use the in-page installation guide. The home-screen shortcut opens that room.

The board needs a connection. By default a disconnect removes your card. If you opted to stay visible, the server keeps it until the deadline and the original tab can reclaim it when it reconnects. A restart clears availability. The app sends no background alerts.

## Fit it into existing conversations

| Where your group works | How to use the board |
| --- | --- |
| Slack | Copy a Slack draft and open a workspace or channel. Colleagues who follow the invitation see Slack suggested first. |
| Teams or Discord | Pin the invitation in a channel. Add a meeting or direct contact link to your reach settings. |
| WhatsApp, Signal, Telegram, or SMS | Choose WhatsApp or copy the message into your existing group. Add your contact link to your card. |
| Email | Paste the invitation into the ongoing thread. An email address can also be a reach option. |
| Notion, a shared document, or a project page | Add the room as a regular link beside your other collaboration links. |
| Zoom, Meet, or Teams calls | Use a meeting link you already have. The meeting’s own access rules still apply. |

Automatic notifications, calendar sync and meeting creation are off. Opening a contact link does not confirm a call connected. A participant can mark another person busy after connecting.

## Privacy and storage

**Rooms have no authentication or access controls.** Anyone who knows a room name can join. Generated names help avoid accidental overlap but do not make a private workspace. Names are self-reported. Shared topics and responses can be deleted without sign-in.

For The Unjournal, use this prototype for nonconfidential coordination. Keep evaluator identities, evaluation details, correspondence, payments, and internal assessments in the existing controlled tools. The same applies to sensitive personal conversations.

- Availability and the optional reconnect key live in server memory. The key is held only by the original tab and the server.
- Names and preferences stay in this browser. Uncheck the remember option in settings to clear saved contacts for the current room.
- Topics and response metadata persist in SQLite at `STORAGE_DIR/db/schmooze.db` (default: `data/db/schmooze.db`).
- Clips persist under `STORAGE_DIR/uploads` (default: `uploads/`). Deleting a prompt or response currently removes database records, not the audio file. Uploaded file URLs are not access-controlled.
- Feedback goes to public GitHub issues. Leave out contact details and room links. The board loads no third-party annotation script.

## Try it with five people

Choose one group and one recurring situation, such as an informal team check-in. Share one room and agree on a short overlap window. Over a week, observe whether people can join unaided, find the room again, reach someone, and start a useful conversation. Ask what prevented use when the room was empty. Use that evidence to choose between alerts, stronger privacy, and a specific platform integration.

See [PROJECT_REVIEW.md](PROJECT_REVIEW.md) for the technical assessment and priorities.

## Run locally

```sh
npm install
npm start
```

Node.js, Express, Socket.IO, and SQLite; vanilla HTML/CSS/JavaScript with no browser build step. The server opens a browser and tries another port if 3000 is occupied. Health check: `GET /api/health` returns an object with `ok: true`.

Local development binds to localhost, which is only usable on your own computer. Use a shared deployment or HTTPS tunnel for remote collaborators and browser recording. `NODE_ENV=production` binds to all interfaces and disables browser opening. Optional variables: `PORT`, `STORAGE_DIR`, `ELECTRON`.

To run the protocol smoke check, start an isolated server, then run the second command in another terminal:

```sh
ELECTRON=1 PORT=3127 STORAGE_DIR=/tmp/available-test node server.js
node scripts/smoke-test.js http://localhost:3127
```

The check requires Node 22 or newer. It uses disposable rooms and includes a full minute of real expiry time. It creates no saved topics or recordings.

## Optional Google Calendar setup for hosts

Manual comparison, the day view and event draft work without credentials. For the private check, enable Google Calendar API in a dedicated Google Cloud project, configure the OAuth audience and consent screen, and add pilot accounts as test users if using external testing. Configure both [free/busy scopes](https://developers.google.com/workspace/calendar/api/auth). The app requests `calendar.freebusy` for primary-only checks or `calendar.events.freebusy` for multiple calendars accessible to the selected account. It uses the [FreeBusy endpoint](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query) only.

Create a [Web application client](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid). Add the exact JavaScript origins you serve, such as `http://localhost`, `http://localhost:3127` for tests or `https://api.unjournal.org` for hosting. Google authorizes the entire origin, including sibling apps. Only use a trusted origin. Set `GOOGLE_CALENDAR_CLIENT_ID` to the public web client ID and restart. No client secret or redirect route is used. The [Google Identity Services popup](https://developers.google.com/identity/oauth2/web/guides/use-token-model) needs scripts from accounts.google.com and requests to www.googleapis.com.

Run `node --test scripts/calendar-test.js` for interval and input checks. Test with a busy block starting in ten minutes. A fifteen-minute post should prompt before sharing. Cancel and check a second tab stays empty, then try five minutes and extend. Verify a denied request leaves manual posting available.

## Optional Slack setup for hosts

To associate a workspace with a room, place a JSON file named `slack-room.json` in the external `STORAGE_DIR` and restart the server. Use the form `{"room":"example","team":"TEXAMPLE1","label":"Example team"}`. The app returns the team ID and label to anyone with that room name. Never put secrets there. This opens the workspace and lets the sender choose the destination every time. Other rooms have an optional device-local destination.

For a separate [Slack slash command](https://docs.slack.dev/interactivity/implementing-slash-commands/), the [app manifest](deploy/slack-manifest.json) requests only the commands scope. Adapt its URL to the deployment before creating the app. Set `SLACK_SIGNING_SECRET` in private service configuration, and set `SLACK_TEAM_ID`, `SLACK_ROOM` and `AVAILABLE_URL` (HTTPS base including trailing slash). Optionally limit the command to `SLACK_CHANNEL_ID`. The route stays disabled without these required settings. After installation, `/whosfree` replies only to the requester with the count, next expiry if any, and room link. Everyone able to invoke the command can obtain that link.

Run `node scripts/slack-test.js` for simulated Slack requests with an ephemeral test secret. The [signature checks](https://docs.slack.dev/authentication/verifying-requests-from-slack/) run on the original request bytes. The script never contacts Slack.

## Hosting

A running Node service is required. `render.yaml` defines a Render deployment with health check `/api/health` and persistent storage at `/var/data`. Preserve the disk for SQLite and clips. `deploy/` contains service and reverse-proxy configuration, including the `/available/` path.

For a deployment under `/available/`, check `/available/api/health`, confirm that a URL with `?r=` keeps its room through the trailing-slash redirect, and run the smoke check with the HTTPS base ending in `/available` (no final slash). Confirm that a second browser sees a post appear and disappear. Publishing the static files alone cannot provide a live board.

The Electron wrapper is experimental, with outstanding packaging and tray-control issues described in the review. Use the browser for the group trial.

## License

MIT
