/**
 * Pure, shared game rules and state transitions for LIE HARD (Office Edition).
 * Used identically by both the Firebase Cloud transport and the Local Office server.
 */

export const PHASES = {
  LOBBY: 'lobby',
  SUBMITTING: 'submitting',
  PLAYING: 'playing',
  REVEAL: 'reveal',
  GAMEOVER: 'gameover'
};

export function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function createPlayer(id, name) {
  return {
    id,
    name: name.trim().slice(0, 24),
    score: 0,
    wins: 0,
    joinedAt: Date.now(),
    statement: '',
    secretType: null,
    submitted: false
  };
}

export function createInitialRoom(code, hostPlayer) {
  return {
    code,
    hostId: hostPlayer.id,
    phase: PHASES.LOBBY,
    roundNumber: 1,
    createdAt: Date.now(),
    players: {
      [hostPlayer.id]: hostPlayer
    },
    remainingTurnIds: [],
    currentTurn: null,
    history: []
  };
}

export function normalizeRoom(room) {
  if (!room) return null;
  const players = room.players || {};
  const remainingTurnIds = Array.isArray(room.remainingTurnIds)
    ? room.remainingTurnIds
    : Object.values(room.remainingTurnIds || {});
  const history = Array.isArray(room.history)
    ? room.history
    : Object.values(room.history || {});
  const currentTurn = room.currentTurn
    ? {
        ...room.currentTurn,
        votes: room.currentTurn.votes || {}
      }
    : null;

  return {
    ...room,
    players,
    remainingTurnIds,
    history,
    currentTurn
  };
}

export function startSubmissionPhase(rawRoom) {
  const room = normalizeRoom(rawRoom);
  const resetPlayers = {};
  for (const [id, p] of Object.entries(room.players)) {
    resetPlayers[id] = {
      ...p,
      statement: '',
      secretType: null,
      submitted: false
    };
  }
  return {
    ...room,
    phase: PHASES.SUBMITTING,
    players: resetPlayers,
    remainingTurnIds: [],
    currentTurn: null
  };
}

export function submitPlayerStatement(rawRoom, playerId, statement, secretType) {
  const room = normalizeRoom(rawRoom);
  const player = room.players[playerId];
  if (!player) throw new Error('Player not found in room.');
  const cleanStatement = String(statement || '').trim();
  if (cleanStatement.length < 3) {
    throw new Error('Statement kam az kam 3 characters ki honi chahiye.');
  }
  if (secretType !== 'TRUTH' && secretType !== 'LIE') {
    throw new Error('TRUTH ya LIE select karna zaroori hai.');
  }
  return {
    ...room,
    players: {
      ...room.players,
      [playerId]: {
        ...player,
        statement: cleanStatement.slice(0, 280),
        secretType,
        submitted: true
      }
    }
  };
}

export function startPlayingOrNextTurn(rawRoom) {
  const room = normalizeRoom(rawRoom);
  let pool = [];

  if (room.phase === PHASES.SUBMITTING) {
    pool = Object.values(room.players)
      .filter((p) => p.submitted && p.statement)
      .map((p) => p.id);
    if (pool.length < 2) {
      throw new Error('Kam az kam 2 players ki statements submit honi chahiye.');
    }
  } else {
    pool = (room.remainingTurnIds || []).filter((id) => room.players[id]?.submitted);
  }

  if (pool.length === 0) {
    return {
      ...room,
      phase: PHASES.GAMEOVER,
      remainingTurnIds: [],
      currentTurn: null
    };
  }

  const randomIndex = Math.floor(Math.random() * pool.length);
  const speakerId = pool[randomIndex];
  const speaker = room.players[speakerId];
  const remaining = pool.filter((id) => id !== speakerId);

  return {
    ...room,
    phase: PHASES.PLAYING,
    remainingTurnIds: remaining,
    currentTurn: {
      speakerId,
      speakerName: speaker.name,
      statement: speaker.statement,
      secretType: speaker.secretType,
      votes: {},
      result: null,
      startedAt: Date.now()
    }
  };
}

export function recordVote(rawRoom, voterId, choice) {
  const room = normalizeRoom(rawRoom);
  if (room.phase !== PHASES.PLAYING || !room.currentTurn) {
    throw new Error('Voting abhi open nahi hai.');
  }
  if (voterId === room.currentTurn.speakerId) {
    throw new Error('Speaker apni hi statement par vote nahi kar sakta.');
  }
  if (choice !== 'TRUTH' && choice !== 'LIE') {
    throw new Error('Invalid vote choice.');
  }
  if (room.currentTurn.votes[voterId]) {
    return room;
  }

  return {
    ...room,
    currentTurn: {
      ...room.currentTurn,
      votes: {
        ...room.currentTurn.votes,
        [voterId]: choice
      }
    }
  };
}

export function revealTurnResult(rawRoom) {
  const room = normalizeRoom(rawRoom);
  if (room.phase !== PHASES.PLAYING || !room.currentTurn) {
    return room;
  }

  const turn = room.currentTurn;
  const votes = turn.votes || {};
  const secretType = turn.secretType;
  let truthVotes = 0;
  let lieVotes = 0;
  let correctVotes = 0;
  let wrongVotes = 0;

  for (const [uid, choice] of Object.entries(votes)) {
    if (uid === turn.speakerId) continue;
    if (choice === 'TRUTH') truthVotes += 1;
    if (choice === 'LIE') lieVotes += 1;
    if (choice === secretType) correctVotes += 1;
    else wrongVotes += 1;
  }

  const totalVotes = correctVotes + wrongVotes;
  let outcome = 'tie';
  if (wrongVotes > correctVotes) {
    outcome = 'speaker_won';
  } else if (correctVotes > wrongVotes) {
    outcome = 'voters_won';
  }

  const updatedPlayers = { ...room.players };
  if (outcome === 'speaker_won') {
    const sp = updatedPlayers[turn.speakerId];
    if (sp) {
      updatedPlayers[turn.speakerId] = {
        ...sp,
        score: (sp.score || 0) + 20,
        wins: (sp.wins || 0) + 1
      };
    }
  } else if (outcome === 'voters_won') {
    for (const [uid, choice] of Object.entries(votes)) {
      if (uid === turn.speakerId) continue;
      if (choice === secretType && updatedPlayers[uid]) {
        updatedPlayers[uid] = {
          ...updatedPlayers[uid],
          score: (updatedPlayers[uid].score || 0) + 10,
          wins: (updatedPlayers[uid].wins || 0) + 1
        };
      }
    }
  } else if (outcome === 'tie' && totalVotes > 0) {
    const sp = updatedPlayers[turn.speakerId];
    if (sp) {
      updatedPlayers[turn.speakerId] = {
        ...sp,
        score: (sp.score || 0) + 5
      };
    }
    for (const [uid, choice] of Object.entries(votes)) {
      if (uid === turn.speakerId) continue;
      if (choice === secretType && updatedPlayers[uid]) {
        updatedPlayers[uid] = {
          ...updatedPlayers[uid],
          score: (updatedPlayers[uid].score || 0) + 5
        };
      }
    }
  }

  const result = {
    truthVotes,
    lieVotes,
    correctVotes,
    wrongVotes,
    totalVotes,
    outcome,
    secretType
  };

  const historyEntry = {
    roundNumber: room.roundNumber,
    speakerId: turn.speakerId,
    speakerName: turn.speakerName,
    statement: turn.statement,
    secretType,
    outcome,
    truthVotes,
    lieVotes
  };

  return {
    ...room,
    phase: PHASES.REVEAL,
    players: updatedPlayers,
    currentTurn: {
      ...turn,
      result
    },
    history: [...(room.history || []), historyEntry]
  };
}

export function startNewRound(rawRoom) {
  const room = normalizeRoom(rawRoom);
  const next = startSubmissionPhase(room);
  return {
    ...next,
    roundNumber: (room.roundNumber || 1) + 1
  };
}
