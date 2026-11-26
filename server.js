// Adiviná la Canción (versión web)
// Cada anfitrión crea una sala con un código de 4 letras; los amigos entran con ese código.
// /        -> pantalla del celular (pulsador)
// /host    -> pantalla del anfitrión (reproduce YouTube)

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const PUB = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

// ---------- HTTP ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/ping' || url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  let file;
  if (url.pathname === '/' || url.pathname === '/jugar') file = 'player.html';
  else if (url.pathname === '/host') file = 'host.html';
  else file = url.pathname.replace(/^\/+/, '');
  const full = path.join(PUB, path.normalize(file));
  if (!full.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

// ---------- Salas ----------
const rooms = new Map(); // code -> room
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O para no confundir

function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[crypto.randomInt(LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
}

function newRoom() {
  const code = newCode();
  const room = {
    code,
    hostKey: crypto.randomBytes(16).toString('hex'),
    lastActive: Date.now(),
    phase: 'esperando', // esperando | abierto | respondiendo | revelado
    round: 0,
    openedAt: 0,
    buzzOrder: [],
    firstId: null,
    lockedOut: [],
    reveal: null,
    leaderId: null,
    hostLoaded: false,
    settings: { dur: '3', penalty: false, half: false },
    players: {},
  };
  rooms.set(code, room);
  return room;
}

function publicState(r) {
  return {
    code: r.code,
    phase: r.phase, round: r.round, buzzOrder: r.buzzOrder, firstId: r.firstId,
    lockedOut: r.lockedOut, reveal: r.reveal, leaderId: r.leaderId,
    hostLoaded: r.hostLoaded, settings: r.settings, judged: !!r.judged, judgeId: r.judgeId || null,
    players: Object.values(r.players).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
  };
}

const wss = new WebSocketServer({ server });
wss.on('error', () => {});

function clientsOf(room) { return [...wss.clients].filter((c) => c.room === room && c.readyState === 1); }
function broadcast(room) {
  room.lastActive = Date.now();
  const msg = JSON.stringify({ type: 'state', state: publicState(room) });
  for (const c of clientsOf(room)) c.send(msg);
}
function toHosts(room, obj) {
  const msg = JSON.stringify(obj);
  for (const c of clientsOf(room)) if (c.role === 'host') c.send(msg);
}
const cleanName = (n) => String(n || '').replace(/[<>]/g, '').trim().slice(0, 20) || 'Sin nombre';
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));

const DURS = ['1', '2', '3', '5', '8', '10', 'inf'];
function applySettings(r, s) {
  if (!s || typeof s !== 'object') return;
  if (DURS.includes(String(s.dur))) r.settings.dur = String(s.dur);
  if (typeof s.penalty === 'boolean') r.settings.penalty = s.penalty;
  if (typeof s.half === 'boolean') r.settings.half = s.half;
}
const CONTROL_ACTIONS = ['new', 'replay', 'more', 'correct', 'half', 'wrong', 'reveal', 'listen'];

function cleanTrack(t) {
  if (!t || typeof t !== 'object') return {};
  return {
    name: String(t.name || '').slice(0, 200),
    artist: String(t.artist || '').slice(0, 200),
    image: /^https:\/\/i\.ytimg\.com\//.test(t.image || '') ? t.image : '',
  };
}

// ---------- Mensajes del anfitrión ----------
function onHostMsg(ws, m) {
  const r = ws.room;
  const first = r.firstId && r.players[r.firstId];
  switch (m.type) {
    case 'newRound':
      r.round += 1; r.phase = 'abierto'; r.openedAt = Date.now();
      r.buzzOrder = []; r.firstId = null; r.lockedOut = []; r.reveal = null;
      r.judged = false; r.judgeId = null;
      break;
    case 'correct':
    case 'half': { // acertó (o solo el artista): también se puede marcar después de revelar
      const target = first || (r.phase === 'revelado' && !r.judged && r.judgeId && r.players[r.judgeId]);
      if (!target || (r.phase === 'revelado' && r.judged)) return;
      const half = m.type === 'half';
      if (half && !r.settings.half) return;
      target.score += half ? 0.5 : 1;
      r.phase = 'revelado';
      r.reveal = { ...(r.reveal || {}), ...cleanTrack(m.track), winnerId: target.id, half, wrongId: null };
      r.judgeId = target.id;
      r.judged = true;
      break;
    }
    case 'wrong': {
      if (r.phase === 'revelado') { // después de revelar: le erró (no se reabre)
        const target = !r.judged && r.judgeId && r.players[r.judgeId];
        if (!target) return;
        if (r.settings.penalty) target.score -= 1;
        if (!r.lockedOut.includes(target.id)) r.lockedOut.push(target.id);
        r.reveal = { ...(r.reveal || {}), wrongId: target.id };
        r.judged = true;
        break;
      }
      if (!first) return; // queda afuera esta ronda y se reabre
      if (r.settings.penalty) first.score -= 1;
      r.lockedOut.push(first.id);
      r.phase = 'abierto';
      r.openedAt = Date.now();
      r.buzzOrder = [];
      r.firstId = null;
      break;
    }
    case 'reveal':
      r.phase = 'revelado';
      r.judgeId = r.firstId; // el que estaba respondiendo todavía se puede juzgar
      r.judged = false;
      r.reveal = { ...cleanTrack(m.track), winnerId: null };
      break;
    case 'adjust': { const p = r.players[m.id]; if (p) p.score += [1, -1, 0.5, -0.5].includes(m.delta) ? m.delta : 0; break; }
    case 'kick':
      delete r.players[m.id];
      if (r.leaderId === m.id) r.leaderId = null;
      for (const c of clientsOf(r)) if (c.playerId === m.id) { send(c, { type: 'kicked' }); c.room = null; }
      break;
    case 'setLeader':
      r.leaderId = r.leaderId === m.id || !r.players[m.id] ? null : m.id;
      break;
    case 'settings': applySettings(r, m.settings); break;
    case 'hostStatus': r.hostLoaded = !!m.loaded; break;
    case 'resetScores':
      for (const p of Object.values(r.players)) p.score = 0;
      Object.assign(r, { round: 0, phase: 'esperando', reveal: null, buzzOrder: [], firstId: null, lockedOut: [] });
      break;
    case 'closeRoom':
      for (const c of clientsOf(r)) { send(c, { type: 'closed' }); c.room = null; }
      rooms.delete(r.code);
      return;
    default: return;
  }
  broadcast(r);
}

// ---------- Mensajes de jugadores ----------
function onPlayerMsg(ws, m) {
  const r = ws.room;
  if (m.type === 'buzz') {
    const id = ws.playerId;
    if (!id || !r.players[id]) return;
    if (r.phase !== 'abierto' && r.phase !== 'respondiendo') return;
    if (r.lockedOut.includes(id) || r.buzzOrder.some((b) => b.id === id)) return;
    r.buzzOrder.push({ id, name: r.players[id].name, ms: Date.now() - r.openedAt });
    if (r.phase === 'abierto') {
      r.phase = 'respondiendo'; r.firstId = id;
      toHosts(r, { type: 'buzzed', id });
    }
    return broadcast(r);
  }
  if (ws.playerId && ws.playerId === r.leaderId) {
    if (m.type === 'control' && CONTROL_ACTIONS.includes(m.action)) return toHosts(r, { type: 'control', action: m.action });
    if (m.type === 'settings') { applySettings(r, m.settings); return broadcast(r); }
  }
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }

    // El anfitrión crea una sala o recupera la suya
    if (m.type === 'host') {
      let r = m.code && rooms.get(String(m.code).toUpperCase());
      if (!r || r.hostKey !== m.hostKey) r = newRoom();
      ws.room = r; ws.role = 'host';
      send(ws, { type: 'room', code: r.code, hostKey: r.hostKey });
      return broadcast(r);
    }
    // Un jugador entra a una sala
    if (m.type === 'join') {
      const r = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!r) return send(ws, { type: 'error', error: 'noRoom' });
      const id = String(m.id || '').slice(0, 64);
      if (!id) return;
      if (!r.players[id] && Object.keys(r.players).length >= 30) return send(ws, { type: 'error', error: 'full' });
      ws.room = r; ws.role = 'player'; ws.playerId = id;
      const p = r.players[id] || { id, score: 0, joinedAt: Date.now() };
      p.name = cleanName(m.name); p.connected = true;
      r.players[id] = p;
      send(ws, { type: 'joined', id, code: r.code });
      return broadcast(r);
    }
    if (!ws.room || !rooms.has(ws.room.code)) return;
    if (ws.role === 'host') onHostMsg(ws, m);
    else onPlayerMsg(ws, m);
  });

  ws.on('close', () => {
    const r = ws.room;
    if (!r || !rooms.has(r.code)) return;
    if (ws.role === 'host') {
      const otherHost = clientsOf(r).some((c) => c !== ws && c.role === 'host');
      if (!otherHost && r.hostLoaded) { r.hostLoaded = false; broadcast(r); }
    }
    if (ws.playerId && r.players[ws.playerId]) {
      const stillHere = clientsOf(r).some((c) => c !== ws && c.playerId === ws.playerId);
      if (!stillHere) { r.players[ws.playerId].connected = false; broadcast(r); }
    }
  });
});

// Conexiones caídas y salas abandonadas
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [code, r] of rooms) {
    const empty = clientsOf(r).length === 0;
    if ((empty && now - r.lastActive > 30 * 60 * 1000) || now - r.lastActive > 6 * 60 * 60 * 1000) rooms.delete(code);
  }
}, 15000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Adiviná la Canción (web) escuchando en el puerto ${PORT}`);
  console.log(`  Anfitrión: http://localhost:${PORT}/host`);
});
