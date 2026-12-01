import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import {
  createInitialRoom,
  createPlayer,
  generateRoomCode,
  normalizeRoom,
  recordVote,
  revealTurnResult,
  startNewRound,
  startPlayingOrNextTurn,
  startSubmissionPhase,
  submitPlayerStatement
} from './src/gameLogic.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const rooms = new Map();

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  if (room) {
    io.to(code).emit('roomUpdate', room);
  }
}

io.on('connection', (socket) => {
  socket.on('createRoom', ({ playerId, playerName }, cb) => {
    try {
      let code = generateRoomCode();
      while (rooms.has(code)) code = generateRoomCode();
      const host = createPlayer(playerId, playerName);
      const room = normalizeRoom(createInitialRoom(code, host));
      rooms.set(code, room);
      socket.join(code);
      cb({ room });
    } catch (e) {
      cb({ error: e.message });
    }
  });

  socket.on('joinRoom', ({ roomCode, playerId, playerName }, cb) => {
    try {
      const room = rooms.get(roomCode);
      if (!room) throw new Error('Room code galat hai ya room band ho gaya.');
      const updated = normalizeRoom({
        ...room,
        players: {
          ...room.players,
          [playerId]: room.players[playerId]
            ? { ...room.players[playerId], name: playerName.trim().slice(0, 24) }
            : createPlayer(playerId, playerName)
        }
      });
      rooms.set(roomCode, updated);
      socket.join(roomCode);
      broadcastRoom(roomCode);
      cb({ room: updated });
    } catch (e) {
      cb({ error: e.message });
    }
  });

  socket.on('watchRoom', ({ roomCode }, cb) => {
    const room = rooms.get(roomCode);
    if (!room) return cb({ error: 'Room nahi mila.' });
    socket.join(roomCode);
    return cb({ room });
  });

  const handleUpdate = (event, fn) => {
    socket.on(event, (payload, cb) => {
      try {
        const room = rooms.get(payload.roomCode);
        if (!room) throw new Error('Room nahi mila.');
        const updated = normalizeRoom(fn(room, payload));
        rooms.set(payload.roomCode, updated);
        broadcastRoom(payload.roomCode);
        cb({ room: updated });
      } catch (e) {
        cb({ error: e.message });
      }
    });
  };

  handleUpdate('startSubmission', (r) => startSubmissionPhase(r));
  handleUpdate('submitStatement', (r, { playerId, statement, secretType }) =>
    submitPlayerStatement(r, playerId, statement, secretType)
  );
  handleUpdate('pickRandomTurn', (r) => startPlayingOrNextTurn(r));
  handleUpdate('castVote', (r, { voterId, choice }) => recordVote(r, voterId, choice));
  handleUpdate('revealResult', (r) => revealTurnResult(r));
  handleUpdate('startNewRound', (r) => startNewRound(r));
});

const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));
app.get('*', (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  const ip = getLanIp();
  console.log('\n🔥 LIE HARD Office Server Chal Raha Hai!');
  console.log(`   Local PC:   http://localhost:${PORT}`);
  console.log(`   Office WiFi: http://${ip}:${PORT}  <-- Phones par yeh kholein!\n`);
});
