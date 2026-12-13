import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { PORT, HEARTBEAT_MS } from './config.js';
import { verifyTicket } from './tickets.js';
import { Room } from './room.js';
import * as api from './api.js';

const rooms = new Map();

function sendError(ws, code) {
  ws.send(JSON.stringify({ type: 'error', payload: { code: code } }));
}

async function getRoom(id) {
  if (rooms.has(id)) return rooms.get(id);

  const res = await api.getRoom(id);
  if (res.status === 404 || res.status === 400) {
    throw new Error('room_not_found');
  }
  if (res.status !== 200) throw new Error('api_unavailable');
  if (res.data.room.status !== 'waiting') {
    throw new Error('already_started');
  }
  if (!rooms.has(id)) rooms.set(id, new Room(id));
  return rooms.get(id);
}

async function handleJoin(ws, payload) {
  const user = verifyTicket(payload.ticket);
  if (!user) {
    sendError(ws, 'bad_ticket');
    ws.close();
    return;
  }
  try {
    const room = await getRoom(payload.roomId);
    room.join(user, ws);
  } catch (err) {
    sendError(ws, err.message);
    ws.close();
  }
}

async function handleMessage(ws, raw) {
  const msg = JSON.parse(raw);

  if (!ws.room) {
    await handleJoin(ws, msg.payload);
    return;
  }

  const room = ws.room;
  try {
    if (msg.type === 'start') {
      room.start();
    } else if (msg.type === 'play') {
      room.play(ws.userId);
    }
  } catch (err) {
    sendError(ws, err.message);
  }
}

const server = createServer((req, res) => res.end('ok'));

const wss = new WebSocketServer({ server: server });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  ws.on('message', (raw) => {
    handleMessage(ws, raw).catch((err) => {
      console.error(err);
      sendError(ws, 'server_error');
    });
  });
  ws.on('close', () => {
    if (ws.room) ws.room.leave(ws);
  });
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, HEARTBEAT_MS);

server.listen(PORT, () => {
  console.log('Realtime service listening on port ' + PORT);
});
