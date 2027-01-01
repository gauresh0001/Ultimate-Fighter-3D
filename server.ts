import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

type FighterId = 'blaze' | 'shadow' | 'titan' | 'nova';
type ArenaId = 'night_city' | 'temple';

interface PlayerSlot {
  ws: WebSocket;
  role: 'host' | 'guest';
  fighterId: FighterId;
  playerName: string;
  ready: boolean;
  lastSeq: number;
  lastPingAt: number;
}

interface Room {
  code: string;
  arenaId: ArenaId;
  status: 'waiting' | 'lobby' | 'countdown' | 'playing' | 'paused' | 'ended';
  createdAt: number;
  host: PlayerSlot;
  guest: PlayerSlot | null;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

const rooms = new Map<string, Room>();

function generateRoomCode(): string {
  for (let i = 0; i < 50; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function getLocalLanIp(): string {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info.family === 'IPv4' && !info.internal) {
        return info.address;
      }
    }
  }
  return '127.0.0.1';
}

function sendJson(ws: WebSocket | null | undefined, payload: Record<string, unknown>): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    arenaId: room.arenaId,
    status: room.status,
    host: {
      fighterId: room.host.fighterId,
      playerName: room.host.playerName,
      ready: room.host.ready,
      connected: room.host.ws.readyState === WebSocket.OPEN,
    },
    guest: room.guest
      ? {
          fighterId: room.guest.fighterId,
          playerName: room.guest.playerName,
          ready: room.guest.ready,
          connected: room.guest.ws.readyState === WebSocket.OPEN,
        }
      : null,
    lanIp: getLocalLanIp(),
  };
}

function broadcastRoomState(room: Room) {
  const state = serializeRoom(room);
  sendJson(room.host.ws, { type: 'room:state', room: state });
  if (room.guest) {
    sendJson(room.guest.ws, { type: 'room:state', room: state });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, lanIp: getLocalLanIp(), activeRooms: rooms.size });
  });

  app.get('/api/download-source', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'releases', 'ultimate-fighter-3d-v1.0.0-source.zip');
    res.download(zipPath, 'ultimate-fighter-3d-v1.0.0-source.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'Source archive not found' });
      }
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = req.params.code.trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({ exists: true, status: room.status, full: Boolean(room.guest) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let joinedRoomCode: string | null = null;
    let joinedRole: 'host' | 'guest' | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: msg.ts });
        return;
      }

      if (type === 'room:create') {
        // Clean up any previous room this socket owned
        if (joinedRoomCode && rooms.has(joinedRoomCode)) {
          const prev = rooms.get(joinedRoomCode)!;
          if (prev.host.ws === ws) rooms.delete(joinedRoomCode);
        }

        const code = generateRoomCode();
        const fighterId = isValidFighter(msg.fighterId) ? msg.fighterId : 'blaze';
        const arenaId = isValidArena(msg.arenaId) ? msg.arenaId : 'night_city';
        const playerName = sanitizePlayerName(msg.playerName, 'PLAYER 1');
        const room: Room = {
          code,
          arenaId,
          status: 'waiting',
          createdAt: Date.now(),
          host: {
            ws,
            role: 'host',
            fighterId,
            playerName,
            ready: false,
            lastSeq: 0,
            lastPingAt: Date.now(),
          },
          guest: null,
          disconnectTimer: null,
        };
        rooms.set(code, room);
        joinedRoomCode = code;
        joinedRole = 'host';
        sendJson(ws, { type: 'room:created', role: 'host', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').replace(/\D/g, '').slice(0, 6);
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room ${code || '------'} was not found.` });
          return;
        }
        if (room.guest && room.guest.ws !== ws && room.guest.ws.readyState === WebSocket.OPEN) {
          sendJson(ws, { type: 'room:error', message: 'Room is already full (2/2 players).' });
          return;
        }
        if (room.disconnectTimer) {
          clearTimeout(room.disconnectTimer);
          room.disconnectTimer = null;
        }
        const fighterId = isValidFighter(msg.fighterId) ? msg.fighterId : 'shadow';
        const playerName = sanitizePlayerName(msg.playerName, 'PLAYER 2');
        room.guest = {
          ws,
          role: 'guest',
          fighterId,
          playerName,
          ready: false,
          lastSeq: 0,
          lastPingAt: Date.now(),
        };
        room.status = room.status === 'paused' ? 'playing' : 'lobby';
        joinedRoomCode = code;
        joinedRole = 'guest';
        sendJson(ws, { type: 'room:joined', role: 'guest', room: serializeRoom(room) });
        broadcastRoomState(room);
        return;
      }

      if (!joinedRoomCode || !joinedRole) return;
      const room = rooms.get(joinedRoomCode);
      if (!room) return;

      const selfSlot = joinedRole === 'host' ? room.host : room.guest;
      const peerSlot = joinedRole === 'host' ? room.guest : room.host;
      if (!selfSlot) return;

      if (type === 'lobby:select') {
        if (isValidFighter(msg.fighterId)) {
          selfSlot.fighterId = msg.fighterId;
          selfSlot.ready = false;
        }
        if (joinedRole === 'host' && isValidArena(msg.arenaId)) {
          room.arenaId = msg.arenaId;
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'lobby:name') {
        selfSlot.playerName = sanitizePlayerName(
          msg.playerName,
          joinedRole === 'host' ? 'PLAYER 1' : 'PLAYER 2',
        );
        broadcastRoomState(room);
        return;
      }

      if (type === 'lobby:ready') {
        selfSlot.ready = Boolean(msg.ready);
        broadcastRoomState(room);
        return;
      }

      if (type === 'match:start') {
        if (joinedRole !== 'host') {
          sendJson(ws, { type: 'room:error', message: 'Only the host can start the match.' });
          return;
        }
        if (!room.guest || !room.host.ready || !room.guest.ready) {
          sendJson(ws, { type: 'room:error', message: 'Both players must be ready before starting.' });
          return;
        }
        room.status = 'playing';
        room.host.lastSeq = 0;
        room.guest.lastSeq = 0;
        const startPayload = {
          type: 'match:started',
          hostFighter: room.host.fighterId,
          guestFighter: room.guest.fighterId,
          hostName: room.host.playerName,
          guestName: room.guest.playerName,
          arenaId: room.arenaId,
          serverTime: Date.now(),
        };
        sendJson(room.host.ws, startPayload);
        sendJson(room.guest.ws, startPayload);
        return;
      }

      if (type === 'match:rematch') {
        if (joinedRole === 'host') {
          room.status = 'lobby';
          room.host.ready = false;
          if (room.guest) room.guest.ready = false;
          broadcastRoomState(room);
        }
        return;
      }

      // Guest sends timestamped, sequence-numbered input frames to the authoritative host
      if (type === 'guest:input' && joinedRole === 'guest') {
        const seq = Number(msg.seq || 0);
        if (seq <= selfSlot.lastSeq) return; // reject stale packet
        selfSlot.lastSeq = seq;
        sendJson(room.host.ws, {
          type: 'guest:input',
          seq,
          ts: Number(msg.ts || Date.now()),
          input: msg.input,
        });
        return;
      }

      // Host broadcasts authoritative match snapshot (positions, health, timer, states, events)
      if (type === 'host:state' && joinedRole === 'host' && peerSlot) {
        const seq = Number(msg.seq || 0);
        if (seq <= selfSlot.lastSeq) return;
        selfSlot.lastSeq = seq;
        sendJson(peerSlot.ws, {
          type: 'host:state',
          seq,
          ts: Number(msg.ts || Date.now()),
          state: msg.state,
        });
        return;
      }

      if (type === 'match:pause') {
        if (peerSlot) {
          sendJson(peerSlot.ws, { type: 'match:paused', by: joinedRole, paused: Boolean(msg.paused) });
        }
        return;
      }

      if (type === 'room:leave') {
        handleDisconnect(joinedRoomCode, joinedRole, ws);
        joinedRoomCode = null;
        joinedRole = null;
      }
    });

    ws.on('close', () => {
      if (joinedRoomCode && joinedRole) {
        handleDisconnect(joinedRoomCode, joinedRole, ws);
      }
    });
  });

  function handleDisconnect(code: string, role: 'host' | 'guest', ws: WebSocket) {
    const room = rooms.get(code);
    if (!room) return;

    if (role === 'host' && room.host.ws === ws) {
      if (room.guest) {
        sendJson(room.guest.ws, {
          type: 'peer:disconnected',
          role: 'host',
          message: 'Host disconnected. Returning to lobby.',
        });
      }
      if (room.disconnectTimer) clearTimeout(room.disconnectTimer);
      rooms.delete(code);
    } else if (role === 'guest' && room.guest && room.guest.ws === ws) {
      const wasPlaying = room.status === 'playing' || room.status === 'countdown';
      room.guest = null;
      room.status = wasPlaying ? 'paused' : 'waiting';
      room.host.ready = false;
      sendJson(room.host.ws, {
        type: 'peer:disconnected',
        role: 'guest',
        message: wasPlaying
          ? 'Player 2 disconnected. Match paused — waiting for reconnection.'
          : 'Player 2 left the room.',
      });
      broadcastRoomState(room);
    }
  }

  // Cleanup stale empty rooms periodically
  setInterval(() => {
    const cutoff = Date.now() - 1000 * 60 * 30;
    for (const [code, room] of rooms.entries()) {
      if (room.createdAt < cutoff && !room.guest) {
        rooms.delete(code);
      }
    }
  }, 60_000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ultimate Fighter 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

function isValidFighter(value: unknown): value is FighterId {
  return value === 'blaze' || value === 'shadow' || value === 'titan' || value === 'nova';
}

function isValidArena(value: unknown): value is ArenaId {
  return value === 'night_city' || value === 'temple';
}

function sanitizePlayerName(raw: unknown, fallback: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .slice(0, 16)
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
