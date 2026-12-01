import { ref, set, get, onValue, runTransaction } from 'firebase/database';
import { io } from 'socket.io-client';
import { getFirebaseDb, isFirebaseConfigured } from './firebaseConfig';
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
} from './gameLogic';

let socketInstance = null;
const LOCAL_ROOM_PREFIX = 'lie_hard_local_room_';
let broadcastChannel = null;

function getChannel() {
  if (typeof BroadcastChannel !== 'undefined' && !broadcastChannel) {
    broadcastChannel = new BroadcastChannel('lie_hard_local_sync');
  }
  return broadcastChannel;
}

export function getTransportMode() {
  if (isFirebaseConfigured()) return 'firebase';
  if (typeof window !== 'undefined' && window.location.port === '3000') return 'socket';
  return 'demo';
}

function getSocket() {
  if (!socketInstance) {
    socketInstance = io({ transports: ['websocket', 'polling'] });
  }
  return socketInstance;
}

function emitSocket(event, payload) {
  return new Promise((resolve, reject) => {
    const socket = getSocket();
    socket.emit(event, payload, (res) => {
      if (res?.error) reject(new Error(res.error));
      else resolve(res);
    });
  });
}

async function mutateFirebaseRoom(roomCode, updater) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase configure nahi hai.');
  const roomRef = ref(db, `rooms/${roomCode}`);
  let err = null;
  const result = await runTransaction(roomRef, (current) => {
    if (!current) return current;
    try {
      return updater(current);
    } catch (e) {
      err = e;
      return undefined;
    }
  });
  if (err) throw err;
  if (!result.committed) throw new Error('Room nahi mila ya update fail hua.');
  return normalizeRoom(result.snapshot.val());
}

function mutateDemoRoom(roomCode, updater) {
  const raw = localStorage.getItem(`${LOCAL_ROOM_PREFIX}${roomCode}`);
  if (!raw) throw new Error('Room code nahi mila.');
  const updated = updater(JSON.parse(raw));
  localStorage.setItem(`${LOCAL_ROOM_PREFIX}${roomCode}`, JSON.stringify(updated));
  getChannel()?.postMessage({ roomCode, room: updated });
  window.dispatchEvent(new CustomEvent('liehard:room', { detail: { roomCode, room: updated } }));
  return normalizeRoom(updated);
}

export async function createRoom(playerId, playerName, preferredMode) {
  const mode = preferredMode || getTransportMode();
  const host = createPlayer(playerId, playerName);

  if (mode === 'firebase') {
    const db = getFirebaseDb();
    let code = generateRoomCode();
    for (let i = 0; i < 5; i += 1) {
      const snap = await get(ref(db, `rooms/${code}`));
      if (!snap.exists()) break;
      code = generateRoomCode();
    }
    const room = createInitialRoom(code, host);
    await set(ref(db, `rooms/${code}`), room);
    return normalizeRoom(room);
  }

  if (mode === 'socket') {
    const res = await emitSocket('createRoom', { playerId, playerName });
    return normalizeRoom(res.room);
  }

  const code = generateRoomCode();
  const room = createInitialRoom(code, host);
  localStorage.setItem(`${LOCAL_ROOM_PREFIX}${code}`, JSON.stringify(room));
  getChannel()?.postMessage({ roomCode: code, room });
  return normalizeRoom(room);
}

export async function joinRoom(roomCode, playerId, playerName, preferredMode) {
  const code = String(roomCode || '').trim();
  if (!code) throw new Error('Room code daalein.');
  const mode = preferredMode || getTransportMode();

  if (mode === 'firebase') {
    const db = getFirebaseDb();
    const snap = await get(ref(db, `rooms/${code}`));
    if (!snap.exists()) throw new Error('Room code galat hai ya room band ho gaya.');
    return mutateFirebaseRoom(code, (room) => {
      const norm = normalizeRoom(room);
      if (norm.players[playerId]) {
        return {
          ...norm,
          players: {
            ...norm.players,
            [playerId]: { ...norm.players[playerId], name: playerName.trim().slice(0, 24) }
          }
        };
      }
      return {
        ...norm,
        players: {
          ...norm.players,
          [playerId]: createPlayer(playerId, playerName)
        }
      };
    });
  }

  if (mode === 'socket') {
    const res = await emitSocket('joinRoom', { roomCode: code, playerId, playerName });
    return normalizeRoom(res.room);
  }

  return mutateDemoRoom(code, (room) => {
    const norm = normalizeRoom(room);
    if (norm.players[playerId]) return norm;
    return {
      ...norm,
      players: {
        ...norm.players,
        [playerId]: createPlayer(playerId, playerName)
      }
    };
  });
}

export function subscribeRoom(roomCode, onRoom, onError, preferredMode) {
  const mode = preferredMode || getTransportMode();

  if (mode === 'firebase') {
    const db = getFirebaseDb();
    if (!db) return () => {};
    const roomRef = ref(db, `rooms/${roomCode}`);
    return onValue(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          onRoom(null);
        } else {
          onRoom(normalizeRoom(snap.val()));
        }
      },
      (err) => onError?.(err)
    );
  }

  if (mode === 'socket') {
    const socket = getSocket();
    const handler = (room) => {
      if (room && room.code === roomCode) {
        onRoom(normalizeRoom(room));
      }
    };
    socket.on('roomUpdate', handler);
    socket.emit('watchRoom', { roomCode }, (res) => {
      if (res?.room) onRoom(normalizeRoom(res.room));
      else if (res?.error) onError?.(new Error(res.error));
    });
    return () => {
      socket.off('roomUpdate', handler);
    };
  }

  const readLocal = () => {
    const raw = localStorage.getItem(`${LOCAL_ROOM_PREFIX}${roomCode}`);
    onRoom(raw ? normalizeRoom(JSON.parse(raw)) : null);
  };
  readLocal();
  const ch = getChannel();
  const onMsg = (ev) => {
    if (ev.data?.roomCode === roomCode) onRoom(normalizeRoom(ev.data.room));
  };
  const onWin = (ev) => {
    if (ev.detail?.roomCode === roomCode) onRoom(normalizeRoom(ev.detail.room));
  };
  ch?.addEventListener('message', onMsg);
  window.addEventListener('liehard:room', onWin);
  return () => {
    ch?.removeEventListener('message', onMsg);
    window.removeEventListener('liehard:room', onWin);
  };
}

async function runAction(roomCode, socketEvent, socketPayload, stateUpdater, preferredMode) {
  const mode = preferredMode || getTransportMode();
  if (mode === 'firebase') {
    return mutateFirebaseRoom(roomCode, stateUpdater);
  }
  if (mode === 'socket') {
    const res = await emitSocket(socketEvent, { roomCode, ...socketPayload });
    return normalizeRoom(res.room);
  }
  return mutateDemoRoom(roomCode, stateUpdater);
}

export const gameActions = {
  startSubmission: (roomCode, mode) =>
    runAction(roomCode, 'startSubmission', {}, startSubmissionPhase, mode),

  submitStatement: (roomCode, playerId, statement, secretType, mode) =>
    runAction(
      roomCode,
      'submitStatement',
      { playerId, statement, secretType },
      (r) => submitPlayerStatement(r, playerId, statement, secretType),
      mode
    ),

  pickRandomTurn: (roomCode, mode) =>
    runAction(roomCode, 'pickRandomTurn', {}, startPlayingOrNextTurn, mode),

  castVote: (roomCode, voterId, choice, mode) =>
    runAction(
      roomCode,
      'castVote',
      { voterId, choice },
      (r) => recordVote(r, voterId, choice),
      mode
    ),

  revealResult: (roomCode, mode) =>
    runAction(roomCode, 'revealResult', {}, revealTurnResult, mode),

  startNewRound: (roomCode, mode) =>
    runAction(roomCode, 'startNewRound', {}, startNewRound, mode)
};
