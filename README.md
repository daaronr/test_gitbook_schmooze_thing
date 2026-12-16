# Who’s Available (The Big Schmooze)

[Open Who’s Available](https://api.unjournal.org/available/) · [Phone and WhatsApp walkthrough](https://api.unjournal.org/available/walkthrough.html)

See who has a few minutes to talk. Pin one room link in an existing WhatsApp group, Slack channel, email thread or project page. People can look without signing up. A card says what someone is up for, how to reach them and when the offer ends.

## Try it with your group

1. Choose **New room** and give it a short label. Choose **Invite via WhatsApp** to review a draft and pick the chat yourself. You can also copy the link.
2. When you have a moment, tap **Quick hello**. Enter a display name and a way to reach you. Anyone with the room name can see what you post.
3. **Tell my group** drafts a message with an end time. Check **Keep my card visible** if you want people to reach you while you use another app. Return to the original tab to stop early.
4. Tap a card to start a conversation in an app you already use. If you rarely overlap, leave a voice prompt in the room.

Use separate rooms for work, personal projects and friends. There are no access controls. Availability expires, but prompts and audio remain on the server. Keep confidential discussions elsewhere.

See the [app guide](vibecode_whoseavailable/README.md) for phone setup, supported channels, privacy and hosting. The [project review](vibecode_whoseavailable/PROJECT_REVIEW.md) covers the group trial and remaining limitations.

## Run locally

```sh
cd vibecode_whoseavailable
npm install
npm start
```

The app opens in your browser. Share a hosted HTTPS link with other people. A localhost link works only on your own computer.

The current app uses Node.js, Express, Socket.IO, SQLite and plain browser JavaScript. Earlier designs and archived builds are background material.

## License

MIT
