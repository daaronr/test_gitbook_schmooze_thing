/**
 * Who's Available — tiny realtime app
 * - Topics & responses persisted in SQLite (./data/schmooze.db).
 * - User availability is ephemeral (in-memory, resets on restart).
 * - Auto-port fallback if 3000 is busy.
 * - Auto-opens browser (mac/win/linux) unless running in Electron.
 */

// Detect if running inside Electron or cloud environment
const isElectron = process.env.ELECTRON === '1';
const isCloud = process.env.RENDER === 'true' || process.env.NODE_ENV === 'production';
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const express = require('express');
const http = require('http');
const multer = require('multer');
const { Server } = require('socket.io');
const db = require('./db');
const { slackCommand } = require('./slack');

// Load availability types configuration
const availabilityConfig = require('./config/availability-types.json');
// Flatten all types from categories into a single set of valid IDs
const validKindIds = new Set(
  availabilityConfig.categories.flatMap(cat => cat.types.map(t => t.id))
);

function validateKinds(kinds) {
  if (!Array.isArray(kinds)) return [];
  return kinds
    .filter(k => validKindIds.has(k))
    .slice(0, availabilityConfig.maxSelections);
}

function clampMinutes(value, fallback=15) {
  const parsed = parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1, Math.min(240, parsed));
}

function normalizeRoom(value) {
  return String(value || 'main').trim().slice(0, 32) || 'main';
}

function validateContacts(value) {
  if (!Array.isArray(value)) return [];
  const types = new Set(availabilityConfig.contactMethods.map(method => method.id));
  return value.filter(method => method && types.has(method.type) && typeof method.value === 'string')
    .slice(0, 5).map(method => ({ type: method.type, value: method.value.trim().slice(0, 500) }));
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const STORAGE_DIR = process.env.STORAGE_DIR || null;
// Optional non-secret routing hint. Never include credentials in this file.
const slackRoomFile = STORAGE_DIR && path.join(STORAGE_DIR, 'slack-room.json');
const slackRoom = slackRoomFile && fs.existsSync(slackRoomFile)
  ? JSON.parse(fs.readFileSync(slackRoomFile, 'utf8')) : null;
const UPLOAD_DIR = STORAGE_DIR ? path.join(STORAGE_DIR, 'uploads') : path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: '1mb' }));
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  next();
});
// Relative URLs work both at / and behind the /available/ reverse proxy.
app.get('/manifest.json', (req, res) => {
  const manifest = { ...require('./public/manifest.json') };
  const room = normalizeRoom(req.query.r);
  manifest.id = `./?r=${encodeURIComponent(room)}`;
  manifest.start_url = manifest.id;
  manifest.name = room === 'main' ? "Who's Available" : `Available: ${room}`;
  res.set('Cache-Control', 'no-store').type('application/manifest+json').json(manifest);
});
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR, {
  setHeaders(res) {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'private, no-store');
  }
}));
app.get('/api/config/calendar', (_req, res) => {
  const id = process.env.GOOGLE_CALENDAR_CLIENT_ID || '';
  res.json({ clientId: /^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(id) ? id : '' });
});

app.get('/api/health', (_req, res) => res.json({ ok: true, now: Date.now() }));
app.get('/api/config/availability-types', (_req, res) => res.json(availabilityConfig));
app.get('/api/config/slack', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const match = slackRoom && typeof req.query.room === 'string' && req.query.room === slackRoom.room &&
    /^T[A-Z0-9]{6,}$/.test(slackRoom.team);
  res.json(match ? { team: slackRoom.team, label: String(slackRoom.label || 'Slack').slice(0, 60) } : {});
});

const upload = multer({
  dest: UPLOAD_DIR,
  fileFilter: (_req, file, accept) => accept(null, /^(audio\/[a-z0-9.+-]+|video\/(webm|mp4))$/i.test(file.mimetype)),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB per clip
});

// --- In-memory store (availability only — ephemeral by design) ---
// rooms: { [room]: { users: Map<socketId, User> } }
const rooms = new Map();

// Use an allowlist, never a copy of the socket roster. Reading a missing room
// must not create a room or fall back to the public demo.
function roomSummary(roomName) {
  const now = Date.now();
  const cards = [...(rooms.get(roomName)?.users.values() || [])]
    .filter(user => user.availableUntil > now)
    .map(user => ({
      ...(user.shareName === true ? { displayName: user.name } : {}),
      modes: user.kinds,
      suggestedMinutes: user.callLength,
      expiresAt: new Date(user.availableUntil).toISOString()
    }))
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  return { asOf: new Date(now).toISOString(), count: cards.length, cards };
}

app.get('/api/availability', (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
  const room = req.query.room;
  if (typeof room !== 'string' || !room.trim() || room !== normalizeRoom(room)) {
    return res.status(400).json({ error: 'Use one exact room name (1–32 characters).' });
  }
  res.json(roomSummary(room));
});

app.post('/api/slack/command', express.raw({ type: 'application/x-www-form-urlencoded', limit: '16kb' }),
  slackCommand(roomSummary));

function getRoom(name='main') {
  if (!rooms.has(name)) rooms.set(name, { users: new Map() });
  return rooms.get(name);
}

function publicRoster(room) {
  // Only show currently available users
  const now = Date.now();
  const list = Array.from(room.users.values())
    .filter(u => u.availableUntil && u.availableUntil > now)
    .map(u => ({
      id: u.id,
      name: u.name,
      kinds: u.kinds,
      tags: u.tags,
      location: u.location,
      note: u.note,
      callLength: u.callLength,
      conversationNote: u.conversationNote,
      contactMethods: u.contactMethods || [],
      availableUntil: u.availableUntil,
      updatedAt: u.updatedAt
    }));
  // sort by time remaining (soonest first)
  list.sort((a,b) => (a.availableUntil - b.availableUntil));
  return { users: list, now };
}
function emitRoster(roomName) {
  const room = getRoom(roomName);
  io.to(roomName).emit('roster', publicRoster(room));
}

function emitTopics(roomName='main') {
  io.to(roomName).emit('topics', db.getTopicsByRoom(roomName));
}

function emitResponses(roomName='main', topicId=null) {
  io.to(roomName).emit('responses', db.getResponsesByRoom(roomName, topicId));
}

// An opted-in card can outlive a phone's socket, only until its original deadline.
// Its resume key stays out of roster responses and is scoped to this room.
setInterval(() => {
  const now = Date.now();
  for (const [roomName, room] of rooms) {
    let changed = false;
    for (const [sid, u] of room.users) {
      if (u.availableUntil && u.availableUntil <= now) {
        u.availableUntil = null;
        if (u.detached) room.users.delete(sid);
        changed = true;
      }
    }
    if (changed) emitRoster(roomName);
    if (!room.users.size && !io.sockets.adapter.rooms.has(roomName)) rooms.delete(roomName);
  }
}, 15 * 1000); // every 15s keep clients fresh

io.on('connection', (socket) => {
  let roomName = 'main';
  let user = null;

  socket.on('join', (payload = {}, ack) => {
    if (!payload || typeof payload !== 'object') return;
    const nextRoom = normalizeRoom(payload.room);
    if (nextRoom !== roomName) {
      const previousRoom = roomName;
      socket.leave(previousRoom);
      rooms.get(previousRoom)?.users.delete(socket.id);
      emitRoster(previousRoom);
    }
    roomName = nextRoom;
    socket.join(roomName);
    const room = getRoom(roomName);
    if (typeof payload.resumeKey === 'string' && /^[a-f0-9]{32}$/.test(payload.resumeKey)) {
      const saved = [...room.users.values()].find(u => u.resumeKey === payload.resumeKey && u.availableUntil > Date.now());
      if (saved) {
        room.users.delete(saved.id);
        user = { ...saved, id: socket.id, detached: false };
        room.users.set(socket.id, user);
        if (typeof ack === 'function') ack(user.availableUntil);
        emitRoster(roomName);
        socket.emit('topics', db.getTopicsByRoom(roomName));
        socket.emit('responses', db.getResponsesByRoom(roomName));
        return;
      }
    }
    const name = String(payload.name || '').trim().slice(0, 64);
    if (typeof ack === 'function') ack(null);
    if (!name) {
      room.users.delete(socket.id);
      user = null;
      emitRoster(roomName);
      socket.emit('topics', db.getTopicsByRoom(roomName));
      socket.emit('responses', db.getResponsesByRoom(roomName));
      return;
    }
    const now = Date.now();
    user = {
      id: socket.id,
      name,
      kinds: validateKinds(payload.kinds),
      tags: String(payload.tags || '').slice(0, 80),
      location: String(payload.location || '').slice(0, 160),
      note: String(payload.note || '').slice(0, 160),
      callLength: clampMinutes(payload.callLength, 15),
      conversationNote: String(payload.conversationNote || '').trim().slice(0, 1000),
      contactMethods: validateContacts(payload.contactMethods),
      availableUntil: null,
      updatedAt: now
    };
    room.users.set(socket.id, user);
    emitRoster(roomName);
    // send topics/responses snapshot for the room
    socket.emit('topics', db.getTopicsByRoom(roomName));
    socket.emit('responses', db.getResponsesByRoom(roomName));
  });

  socket.on('set-available', (payload = {}) => {
    if (!payload || typeof payload !== 'object') return;
    const room = getRoom(roomName);
    if (!room.users.has(socket.id)) return;
    const minutes = clampMinutes(payload.minutes, 15);
    const now = Date.now();
    const deadline = now + minutes * 60000;
    const until = Number.isSafeInteger(payload.stopAt) ? Math.min(deadline, payload.stopAt) : deadline;
    if (until <= now) return;
    const u = room.users.get(socket.id);
    // allow updating profile fields at the same time
    if (payload.kinds) u.kinds = validateKinds(payload.kinds);
    if (typeof payload.tags === 'string') u.tags = String(payload.tags).slice(0,80);
    if (typeof payload.location === 'string') u.location = String(payload.location).slice(0,160);
    if (typeof payload.note === 'string') u.note = String(payload.note).slice(0,160);
    if (payload.callLength) u.callLength = clampMinutes(payload.callLength, 15);
    if (typeof payload.conversationNote === 'string') u.conversationNote = String(payload.conversationNote || '').trim().slice(0,1000);
    if (Array.isArray(payload.contactMethods)) u.contactMethods = validateContacts(payload.contactMethods);

    u.resumeKey = typeof payload.resumeKey === 'string' && /^[a-f0-9]{32}$/.test(payload.resumeKey)
      ? payload.resumeKey : null;
    u.shareName = payload.shareName === true;
    u.availableUntil = until;
    u.updatedAt = now;
    emitRoster(roomName);
  });

  socket.on('update-availability', (payload = {}) => {
    if (!payload || typeof payload !== 'object') return;
    const room = getRoom(roomName);
    if (!room.users.has(socket.id)) return;
    const u = room.users.get(socket.id);
    if (typeof payload.shareName === 'boolean') u.shareName = payload.shareName;
    if (payload.kinds) u.kinds = validateKinds(payload.kinds);
    if (typeof payload.tags === 'string') u.tags = String(payload.tags).slice(0,80);
    if (typeof payload.location === 'string') u.location = String(payload.location).slice(0,160);
    if (typeof payload.note === 'string') u.note = String(payload.note).slice(0,160);
    if (payload.callLength) u.callLength = clampMinutes(payload.callLength, 15);
    if (typeof payload.conversationNote === 'string') u.conversationNote = String(payload.conversationNote || '').trim().slice(0,1000);
    if (Array.isArray(payload.contactMethods)) u.contactMethods = validateContacts(payload.contactMethods);
    u.updatedAt = Date.now();
    emitRoster(roomName);
  });

  socket.on('keep-visible', (key, ack) => {
    if (typeof ack !== 'function') return;
    if (!user || rooms.get(roomName)?.users.get(socket.id) !== user || user.availableUntil <= Date.now()) return ack(false);
    user.resumeKey = typeof key === 'string' && /^[a-f0-9]{32}$/.test(key) ? key : null;
    ack(Boolean(user.resumeKey));
  });

  socket.on('extend', (payload = {}) => {
    if (!payload || typeof payload !== 'object') return;
    const room = getRoom(roomName);
    if (!room.users.has(socket.id)) return;
    const addMin = clampMinutes(payload.minutes, 10);
    const now = Date.now();
    const u = room.users.get(socket.id);
    if (!u.availableUntil || u.availableUntil <= now) return;
    u.availableUntil = Math.min(now + 240 * 60000, u.availableUntil + addMin * 60000);
    u.updatedAt = now;
    emitRoster(roomName);
  });

  socket.on('done', () => {
    const room = getRoom(roomName);
    if (!room.users.has(socket.id)) return;
    const u = room.users.get(socket.id);
    u.availableUntil = null;
    u.updatedAt = Date.now();
    emitRoster(roomName);
  });

  socket.on('start-conversation', (payload) => {
    const room = getRoom(roomName);
    const targetId = String(payload?.targetId || '').slice(0, 120);
    if (!targetId || !room.users.has(targetId)) return;
    const target = room.users.get(targetId);
    target.availableUntil = null;
    if (target.detached) room.users.delete(targetId);
    target.updatedAt = Date.now();
    io.to(targetId).emit('availability-ended', {
      reason: 'conversation-started',
      by: user?.name || ''
    });
    emitRoster(roomName);
  });

  socket.on('disconnect', () => {
    const room = getRoom(roomName);
    if (user?.resumeKey && user.availableUntil > Date.now()) {
      user.detached = true;
    } else {
      room.users.delete(socket.id);
    }
    emitRoster(roomName);
  });
});

// Topics API
app.get('/api/topics', (req, res) => {
  const roomName = normalizeRoom(req.query.room);
  res.json(db.getTopicsByRoom(roomName));
});

app.post('/api/topics', (req, res) => {
  const title = String(req.body.title || '').trim().slice(0, 160);
  if (!title) return res.status(400).json({ error: 'Title required' });
  const roomName = normalizeRoom(req.body.room);
  const prompt = String(req.body.prompt || '').trim().slice(0, 400);
  const maxMinutes = clampMinutes(req.body.maxMinutes, 5);
  const dueAt = req.body.dueAt ? Date.parse(req.body.dueAt) : null;
  const createdBy = String(req.body.createdBy || '').trim().slice(0, 80) || 'anon';
  const recentDuplicate = db.getRecentDuplicateTopic(roomName, title, prompt, createdBy, Date.now() - 5000);
  if (recentDuplicate) return res.json(recentDuplicate);
  const topic = {
    id: `t_${Date.now()}_${Math.random().toString(16).slice(2,6)}`,
    title,
    prompt,
    maxMinutes,
    room: roomName,
    dueAt: Number.isFinite(dueAt) ? dueAt : null,
    createdBy,
    createdAt: Date.now()
  };
  db.insertTopic(topic);
  emitTopics(roomName);
  res.json(topic);
});

// Delete a topic (and its responses via CASCADE)
app.delete('/api/topics/:id', (req, res) => {
  const topic = db.getTopicById(req.params.id);
  if (!topic) return res.status(404).json({ error: 'Not found' });
  db.deleteTopic(topic.id);
  emitTopics(topic.room);
  emitResponses(topic.room);
  res.json({ ok: true });
});

// Delete a response
app.delete('/api/responses/:id', (req, res) => {
  const resp = db.getResponseById(req.params.id);
  if (!resp) return res.status(404).json({ error: 'Not found' });
  db.deleteResponse(resp.id);
  emitResponses(resp.room);
  res.json({ ok: true });
});

// Upload audio clip
app.post('/api/upload', upload.single('audio'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  // Keep the random filename; expose via /uploads
  res.json({
    url: `/uploads/${req.file.filename}`,
    original: req.file.originalname,
    size: req.file.size
  });
});

// Responses API
app.get('/api/responses', (req, res) => {
  const roomName = normalizeRoom(req.query.room);
  const topicId = req.query.topicId ? String(req.query.topicId) : null;
  res.json(db.getResponsesByRoom(roomName, topicId));
});

app.post('/api/responses', (req, res) => {
  const topicId = String(req.body.topicId || '').trim();
  const topic = db.getTopicById(topicId);
  if (!topic) return res.status(400).json({ error: 'Unknown topic' });
  const roomName = topic.room;
  const name = String(req.body.name || '').trim().slice(0, 64);
  if (!name) return res.status(400).json({ error: 'Name required' });
  const audioUrl = String(req.body.audioUrl || '').trim();
  if (!/^\/uploads\/[a-f0-9]{32}$/.test(audioUrl) || !fs.existsSync(path.join(UPLOAD_DIR, path.basename(audioUrl)))) {
    return res.status(400).json({ error: 'Choose a clip uploaded here' });
  }
  const tags = String(req.body.tags || '').slice(0, 120);
  const note = String(req.body.note || '').slice(0, 200);
  const duration = Math.max(0, Math.min(60 * 60, parseInt(req.body.duration || 0, 10))); // seconds

  const response = {
    id: `r_${Date.now()}_${Math.random().toString(16).slice(2,6)}`,
    topicId,
    room: roomName,
    name,
    tags,
    note,
    audioUrl,
    duration,
    createdAt: Date.now()
  };
  db.insertResponse(response);
  emitResponses(roomName);
  res.json(response);
});

// --- Auto-port fallback and auto-open
function openBrowser(url) {
  let cmd = null;
  if (process.platform === 'darwin') cmd = `open "${url}"`;
  else if (process.platform === 'win32') cmd = `start "" "${url}"`;
  else cmd = `xdg-open "${url}"`;
  exec(cmd, (err) => {
    if (err) {
      console.log('Open your browser at:', url);
    }
  });
}

function startServer(port, triesLeft=5) {
  // Bind to 0.0.0.0 for cloud, localhost for local dev
  const host = isCloud ? '0.0.0.0' : 'localhost';
  server
    .listen(port, host, () => {
      const url = `http://localhost:${port}`;
      console.log(`Who's Available running on ${url}`);
      // Open the default browser once (unless in Electron or cloud)
      if (!isElectron && !isCloud) {
        openBrowser(url);
      }
    })
    .on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && triesLeft > 0 && !isCloud) {
        console.log(`Port ${port} in use. Trying ${port+1}...`);
        startServer(port + 1, triesLeft - 1);
      } else {
        console.error('Server error:', err);
        process.exit(1);
      }
    });
}

const basePort = parseInt(process.env.PORT || '3000', 10);
startServer(basePort);
