import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  LogOut,
  Mic,
  Play,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trophy,
  Users,
  Wifi
} from 'lucide-react';
import { PHASES } from './gameLogic';
import {
  createRoom,
  gameActions,
  getTransportMode,
  joinRoom,
  subscribeRoom
} from './transport';
import FirebaseModal from './components/FirebaseModal';

function getOrCreatePlayerId() {
  let id = localStorage.getItem('lie_hard_player_id');
  if (!id) {
    id = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    localStorage.setItem('lie_hard_player_id', id);
  }
  return id;
}

export default function App() {
  const [playerId] = useState(() => getOrCreatePlayerId());
  const [playerName, setPlayerName] = useState(
    () => localStorage.getItem('lie_hard_player_name') || ''
  );
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || '';
  });
  const [activeRoomCode, setActiveRoomCode] = useState(
    () => localStorage.getItem('lie_hard_room_code') || ''
  );
  const [room, setRoom] = useState(null);
  const [mode, setMode] = useState(() => getTransportMode());
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false);

  const [statementText, setStatementText] = useState('');
  const [secretChoice, setSecretChoice] = useState(null);
  const [pendingVote, setPendingVote] = useState(null);
  const [hideSecret, setHideSecret] = useState(false);

  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    localStorage.setItem('lie_hard_player_name', playerName);
  }, [playerName]);

  useEffect(() => {
    if (!activeRoomCode) {
      setRoom(null);
      return undefined;
    }
    localStorage.setItem('lie_hard_room_code', activeRoomCode);
    const unsub = subscribeRoom(
      activeRoomCode,
      (nextRoom) => {
        if (!nextRoom) {
          setError('Room band ho gaya ya maujood nahi hai.');
          setActiveRoomCode('');
          localStorage.removeItem('lie_hard_room_code');
        } else {
          setRoom(nextRoom);
        }
      },
      (err) => setError(err?.message || 'Connection error'),
      mode
    );
    return () => unsub?.();
  }, [activeRoomCode, mode]);

  useEffect(() => {
    setPendingVote(null);
    setHideSecret(false);
  }, [room?.currentTurn?.speakerId, room?.phase]);

  useEffect(() => {
    if (room?.phase === PHASES.SUBMITTING && !room.players?.[playerId]?.submitted) {
      setStatementText('');
      setSecretChoice(null);
    }
  }, [room?.phase, room?.roundNumber, playerId]);

  useEffect(() => {
    if (!room?.code) return;
    const base = window.location.origin.startsWith('http')
      ? `${window.location.origin}/?room=${room.code}`
      : `Room Code: ${room.code}`;
    QRCode.toDataURL(base, { width: 280, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [room?.code]);

  const playersList = useMemo(() => {
    if (!room?.players) return [];
    return Object.values(room.players).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
  }, [room?.players]);

  const leaderboard = useMemo(() => {
    return [...playersList].sort((a, b) => (b.score || 0) - (a.score || 0) || (b.wins || 0) - (a.wins || 0));
  }, [playersList]);

  const isHost = room?.hostId === playerId;
  const me = room?.players?.[playerId];

  const runSafe = async (fn) => {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e?.message || 'Kuch masla aa gaya.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = () => {
    if (playerName.trim().length < 2) {
      setError('Apna naam likhein (kam az kam 2 letters).');
      return;
    }
    runSafe(async () => {
      const created = await createRoom(playerId, playerName, mode);
      setRoom(created);
      setActiveRoomCode(created.code);
    });
  };

  const handleJoinRoom = () => {
    if (playerName.trim().length < 2) {
      setError('Apna naam likhein (kam az kam 2 letters).');
      return;
    }
    if (joinCode.trim().length < 4) {
      setError('4-digit Room Code daalein.');
      return;
    }
    runSafe(async () => {
      const joined = await joinRoom(joinCode.trim(), playerId, playerName, mode);
      setRoom(joined);
      setActiveRoomCode(joined.code);
    });
  };

  const handleLeave = () => {
    localStorage.removeItem('lie_hard_room_code');
    setActiveRoomCode('');
    setRoom(null);
    setError('');
  };

  const handleCopyInvite = async () => {
    if (!room?.code) return;
    const url = window.location.origin.startsWith('http')
      ? `${window.location.origin}/?room=${room.code}`
      : room.code;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const modeBadge = () => {
    if (mode === 'firebase') {
      return (
        <button className="pill-btn cloud" onClick={() => setFirebaseModalOpen(true)}>
          <Cloud size={14} /> Cloud Active
        </button>
      );
    }
    if (mode === 'socket') {
      return (
        <button className="pill-btn local" onClick={() => setFirebaseModalOpen(true)}>
          <Wifi size={14} /> Office Wi-Fi
        </button>
      );
    }
    return (
      <button className="pill-btn local" onClick={() => setFirebaseModalOpen(true)}>
        <Sparkles size={14} /> Setup Cloud
      </button>
    );
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">LH</div>
          <div>
            <div className="brand-title">LIE HARD</div>
            <div className="brand-sub">Catch Me If You Can</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {modeBadge()}
          {room && (
            <button className="pill-btn" onClick={handleLeave} title="Leave Room">
              <LogOut size={14} />
            </button>
          )}
        </div>
      </header>

      {error && <div className="error-box">{error}</div>}

      {/* HOME / JOIN SCREEN */}
      {!room && (
        <div className="stack">
          <div className="card stack">
            <div>
              <h1 className="card-title" style={{ fontSize: 22 }}>Office Bluff Showdown</h1>
              <p className="muted">
                Sab apni ek secret statement likhein — <b>TRUTH</b> ya <b>LIE</b>. System randomly kisi ek ki baari layega, aur baaki sab sawal jawab karke jhoot pakdenge!
              </p>
            </div>

            <div>
              <label className="label">Aapka Naam</label>
              <input
                className="input"
                placeholder="e.g. Ali, Sara, Hamza..."
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" disabled={busy} onClick={handleCreateRoom}>
              <Crown size={18} />
              Host a Game (Create Room)
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.1)' }} />
              <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>YA JOIN KAREIN</span>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.1)' }} />
            </div>

            <div>
              <label className="label">Room Code</label>
              <input
                className="input code-input"
                inputMode="numeric"
                placeholder="4829"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <button className="btn btn-secondary" disabled={busy} onClick={handleJoinRoom}>
              <Users size={18} />
              Join Room
            </button>
          </div>

          {mode === 'demo' && (
            <div className="card stack" style={{ borderColor: 'rgba(255,184,0,0.35)' }}>
              <div className="row-between">
                <b style={{ fontSize: 14, color: '#fde68a' }}>Cloud / Multi-Phone Connect Kaise Karein?</b>
              </div>
              <p className="muted">
                Abhi app <b>Local Browser Demo</b> mode mein hai (same phone/browser ke 2 tabs par test kar sakte hain).
                Sab ke alag-alag phones par khelne ke liye upar <b>"Setup Cloud"</b> par tap karke apna free Firebase config daalein, ya office Wi-Fi par <code>npm run office</code> chalayein.
              </p>
            </div>
          )}
        </div>
      )}

      {/* LOBBY SCREEN */}
      {room && room.phase === PHASES.LOBBY && (
        <div className="stack">
          <div className="card stack">
            <div className="room-hero">
              <div className="label" style={{ marginBottom: 2 }}>ROOM CODE</div>
              <div className="room-code">{room.code}</div>
              {qrUrl && (
                <div className="qr-wrap">
                  <img src={qrUrl} alt={`Room ${room.code} QR`} />
                </div>
              )}
              <p className="muted" style={{ marginTop: 6 }}>
                Office mein sab apne phone par yeh QR scan karein ya code daalein.
              </p>
              <button
                className="btn btn-secondary"
                style={{ marginTop: 10, padding: '10px 14px', fontSize: 14 }}
                onClick={handleCopyInvite}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
              </button>
            </div>

            <div className="row-between">
              <span className="label" style={{ margin: 0 }}>Players Joined ({playersList.length})</span>
              <span className="muted">Min 2 players</span>
            </div>

            <div className="player-list">
              {playersList.map((p) => (
                <div className="player-row" key={p.id}>
                  <div className="player-name">
                    <span>{p.name}</span>
                    {p.id === room.hostId && <span className="tag tag-host">HOST</span>}
                    {p.id === playerId && <span className="tag tag-you">YOU</span>}
                  </div>
                  <span className="tag tag-ready">IN LOBBY</span>
                </div>
              ))}
            </div>

            {isHost ? (
              <button
                className="btn btn-primary"
                disabled={busy || playersList.length < 2}
                onClick={() => runSafe(() => gameActions.startSubmission(room.code, mode))}
              >
                <Play size={18} />
                Start Game (Write Statements)
              </button>
            ) : (
              <div className="card" style={{ padding: 12, textAlign: 'center' }}>
                <p className="muted">Host ke game start karne ka intezar karein...</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STATEMENT SUBMISSION PHASE */}
      {room && room.phase === PHASES.SUBMITTING && (
        <div className="stack">
          <div className="card stack">
            <div className="row-between">
              <span className="tag tag-host">ROUND {room.roundNumber}</span>
              <span className="muted">
                {playersList.filter((p) => p.submitted).length} / {playersList.length} Ready
              </span>
            </div>

            {!me?.submitted ? (
              <>
                <h2 className="card-title">Apni Secret Statement Likhein</h2>
                <p className="muted">
                  Koi aisi baat likhein jo sach bhi lag sake ya jhoot bhi — baad mein aap ko sab ko convince karna hoga ke yeh <b>TRUTH</b> hai!
                </p>

                <textarea
                  className="textarea"
                  maxLength={280}
                  placeholder="e.g. Maine ek baar CEO ki chair par baith kar client call attend ki thi..."
                  value={statementText}
                  onChange={(e) => setStatementText(e.target.value)}
                />

                <div>
                  <label className="label">Asliyat Kya Hai? (Sirf aap dekh sakte hain)</label>
                  <div className="grid-2">
                    <button
                      type="button"
                      className={`btn btn-truth ${secretChoice === 'TRUTH' ? 'active' : ''}`}
                      onClick={() => setSecretChoice('TRUTH')}
                    >
                      TRUTH (Sach)
                    </button>
                    <button
                      type="button"
                      className={`btn btn-lie ${secretChoice === 'LIE' ? 'active' : ''}`}
                      onClick={() => setSecretChoice('LIE')}
                    >
                      LIE (Jhoot)
                    </button>
                  </div>
                </div>

                <button
                  className="btn btn-primary"
                  disabled={busy || statementText.trim().length < 3 || !secretChoice}
                  onClick={() =>
                    runSafe(() =>
                      gameActions.submitStatement(room.code, playerId, statementText, secretChoice, mode)
                    )
                  }
                >
                  <Check size={18} />
                  Lock My Statement
                </button>
              </>
            ) : (
              <div className="stack" style={{ textAlign: 'center', padding: '10px 0' }}>
                <div className="speaker-chip" style={{ margin: '0 auto' }}>
                  <Check size={14} /> Statement Locked!
                </div>
                <h2 className="card-title">Taiyar Rahein!</h2>
                <p className="muted">
                  Baaki players ki statements ka intezar hai. Host ko bhi nahi pata ke sabse pehle kiski baari aayegi!
                </p>
              </div>
            )}
          </div>

          <div className="card stack">
            <div className="row-between">
              <span className="label" style={{ margin: 0 }}>Submission Status</span>
              <span className="muted">Secret Hidden</span>
            </div>
            <div className="player-list">
              {playersList.map((p) => (
                <div className="player-row" key={p.id}>
                  <div className="player-name">
                    <span>{p.name}</span>
                    {p.id === room.hostId && <span className="tag tag-host">HOST</span>}
                  </div>
                  <span className={`tag ${p.submitted ? 'tag-ready' : 'tag-wait'}`}>
                    {p.submitted ? 'READY ✓' : 'WRITING...'}
                  </span>
                </div>
              ))}
            </div>

            {isHost && (
              <button
                className="btn btn-gold"
                disabled={busy || playersList.filter((p) => p.submitted).length < 2}
                onClick={() => runSafe(() => gameActions.pickRandomTurn(room.code, mode))}
              >
                <Shuffle size={18} />
                Pick Random Player & Start!
              </button>
            )}
          </div>
        </div>
      )}

      {/* PLAYING / GRILLING & VOTING PHASE */}
      {room && room.phase === PHASES.PLAYING && room.currentTurn && (
        <TurnPlayView
          room={room}
          playerId={playerId}
          playersList={playersList}
          isHost={isHost}
          pendingVote={pendingVote}
          setPendingVote={setPendingVote}
          hideSecret={hideSecret}
          setHideSecret={setHideSecret}
          busy={busy}
          onVote={(choice) =>
            runSafe(() => gameActions.castVote(room.code, playerId, choice, mode))
          }
          onReveal={() => runSafe(() => gameActions.revealResult(room.code, mode))}
        />
      )}

      {/* REVEAL PHASE */}
      {room && room.phase === PHASES.REVEAL && room.currentTurn?.result && (
        <RevealView
          room={room}
          playerId={playerId}
          leaderboard={leaderboard}
          isHost={isHost}
          busy={busy}
          onNextTurn={() => runSafe(() => gameActions.pickRandomTurn(room.code, mode))}
        />
      )}

      {/* GAME OVER PHASE */}
      {room && room.phase === PHASES.GAMEOVER && (
        <div className="stack">
          <div className="card stack" style={{ textAlign: 'center' }}>
            <Trophy size={44} color="#ffb800" style={{ margin: '0 auto' }} />
            <h2 className="card-title" style={{ fontSize: 24 }}>
              {leaderboard[0]?.name} Jeet Gaya! 🎉
            </h2>
            <p className="muted">
              Round {room.roundNumber} Khatam — Certified Office Bluff Master!
            </p>

            <div className="player-list" style={{ textAlign: 'left', marginTop: 8 }}>
              {leaderboard.map((p, idx) => (
                <div className="player-row" key={p.id}>
                  <div className="player-name">
                    <span style={{ color: idx === 0 ? '#ffb800' : '#a49db8', width: 20 }}>
                      #{idx + 1}
                    </span>
                    <span>{p.name}</span>
                    {p.id === playerId && <span className="tag tag-you">YOU</span>}
                  </div>
                  <span style={{ fontWeight: 800, color: '#ffb800' }}>{p.score || 0} pts</span>
                </div>
              ))}
            </div>

            {isHost ? (
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runSafe(() => gameActions.startNewRound(room.code, mode))}
              >
                <RefreshCw size={18} />
                Play Next Round (Nayi Statements)
              </button>
            ) : (
              <p className="muted">Host next round start kar sakta hai!</p>
            )}
          </div>

          {room.history?.length > 0 && (
            <div className="card stack">
              <span className="label" style={{ margin: 0 }}>Round Recap</span>
              {room.history.map((h, i) => (
                <div
                  key={`${h.speakerId}_${i}`}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.06)'
                  }}
                >
                  <div className="row-between" style={{ marginBottom: 4 }}>
                    <b style={{ fontSize: 13 }}>{h.speakerName}</b>
                    <span className={`tag ${h.secretType === 'TRUTH' ? 'tag-ready' : 'tag-host'}`}>
                      {h.secretType}
                    </span>
                  </div>
                  <p className="muted" style={{ color: '#e4e1f0', fontSize: 13 }}>"{h.statement}"</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <FirebaseModal
        open={firebaseModalOpen}
        onClose={() => setFirebaseModalOpen(false)}
        onSaved={() => {
          setMode(getTransportMode());
          setError('');
        }}
      />
    </div>
  );
}

function TurnPlayView({
  room,
  playerId,
  playersList,
  isHost,
  pendingVote,
  setPendingVote,
  hideSecret,
  setHideSecret,
  busy,
  onVote,
  onReveal
}) {
  const turn = room.currentTurn;
  const isSpeaker = turn.speakerId === playerId;
  const myVote = turn.votes?.[playerId];
  const eligibleVoters = playersList.filter((p) => p.id !== turn.speakerId);
  const votesCount = eligibleVoters.filter((p) => Boolean(turn.votes?.[p.id])).length;
  const allVoted = eligibleVoters.length > 0 && votesCount >= eligibleVoters.length;

  return (
    <div className="stack">
      <div className="card spotlight-card stack">
        <div className="row-between">
          <div className="speaker-chip" style={{ marginBottom: 0 }}>
            <Mic size={14} /> {turn.speakerName} ki Baari Hai!
          </div>
          <span className="muted" style={{ fontSize: 12 }}>
            {room.remainingTurnIds?.length || 0} left
          </span>
        </div>

        <p className="statement-box">"{turn.statement}"</p>

        {isSpeaker ? (
          <div className="stack" style={{ gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ justifyContent: 'space-between', padding: '10px 14px', fontSize: 14 }}
              onClick={() => setHideSecret(!hideSecret)}
            >
              <span>
                Aapki Asliyat:{' '}
                <b style={{ color: turn.secretType === 'TRUTH' ? '#6ee7b7' : '#ff3d6e' }}>
                  {hideSecret ? '••••••' : turn.secretType}
                </b>
              </span>
              {hideSecret ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
            <p className="muted">
              Aap speaker hain! Office mein sab ko convince karein ke yeh <b>TRUTH</b> hai. Logon ke sawalon ka jawaab dein!
            </p>
          </div>
        ) : (
          <div className="stack">
            {!myVote ? (
              <>
                <p className="muted">
                  <b>{turn.speakerName}</b> se sawal-jawab karein! Aap ko kya lagta hai — yeh statement <b>TRUTH</b> hai ya <b>LIE</b>?
                </p>
                <div className="grid-2">
                  <button
                    type="button"
                    className={`btn btn-truth ${pendingVote === 'TRUTH' ? 'active' : ''}`}
                    onClick={() => setPendingVote('TRUTH')}
                  >
                    TRUTH
                  </button>
                  <button
                    type="button"
                    className={`btn btn-lie ${pendingVote === 'LIE' ? 'active' : ''}`}
                    onClick={() => setPendingVote('LIE')}
                  >
                    LIE
                  </button>
                </div>
                <button
                  className="btn btn-primary"
                  disabled={busy || !pendingVote}
                  onClick={() => onVote(pendingVote)}
                >
                  <Check size={18} />
                  Lock Vote ({pendingVote || '...'})
                </button>
              </>
            ) : (
              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  textAlign: 'center',
                  background: 'rgba(255,255,255,0.06)'
                }}
              >
                <span className="muted">Aapne vote lock kar diya: </span>
                <b style={{ color: myVote === 'TRUTH' ? '#6ee7b7' : '#ff3d6e' }}>{myVote}</b>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card stack">
        <div className="row-between">
          <span className="label" style={{ margin: 0 }}>Votes Locked</span>
          <span style={{ fontWeight: 700, fontSize: 13 }}>
            {votesCount} / {eligibleVoters.length}
          </span>
        </div>

        <div className="voter-chips">
          {eligibleVoters.map((v) => {
            const hasVoted = Boolean(turn.votes?.[v.id]);
            return (
              <span key={v.id} className={`voter-chip ${hasVoted ? 'ok' : ''}`}>
                {v.name} {hasVoted ? '✓' : '...'}
              </span>
            );
          })}
        </div>

        {isHost && (
          <button
            className={`btn ${allVoted ? 'btn-gold' : 'btn-secondary'}`}
            disabled={busy || votesCount === 0}
            onClick={onReveal}
          >
            <Flame size={18} />
            {allVoted ? 'Reveal Result!' : `Reveal Result (${votesCount}/${eligibleVoters.length} Voted)`}
          </button>
        )}
      </div>
    </div>
  );
}

function RevealView({ room, playerId, leaderboard, isHost, busy, onNextTurn }) {
  const turn = room.currentTurn;
  const res = turn.result;
  const truthPct = res.totalVotes > 0 ? Math.round((res.truthVotes / res.totalVotes) * 100) : 0;
  const liePct = res.totalVotes > 0 ? 100 - truthPct : 0;

  let bannerClass = 'tie';
  let headline = 'Tie Ho Gaya! ⚖️';
  let subline = 'Equal votes! Speaker aur sahi voters dono ko +5 points.';

  if (res.outcome === 'speaker_won') {
    bannerClass = 'speaker';
    headline = `${turn.speakerName} JEET GAYA! 🔥`;
    subline = `Majority bewakoof ban gayi! ${turn.speakerName} ko +20 pts, baaki sab haar gaye!`;
  } else if (res.outcome === 'voters_won') {
    bannerClass = 'voters';
    headline = `Sach Pakda Gaya! 🕵️`;
    subline = `${turn.speakerName} haar gaya! Sahi vote karne walon ko +10 pts.`;
  }

  return (
    <div className="stack">
      <div className="card stack">
        <div style={{ textAlign: 'center' }}>
          <div className="label">ASLI JAWAB THA</div>
          <div
            style={{
              display: 'inline-block',
              padding: '8px 22px',
              borderRadius: 999,
              fontFamily: 'Space Grotesk, sans-serif',
              fontSize: 26,
              fontWeight: 800,
              background: res.secretType === 'TRUTH' ? 'var(--emerald-soft)' : 'var(--crimson-soft)',
              color: res.secretType === 'TRUTH' ? '#6ee7b7' : '#ff3d6e',
              border: `2px solid ${res.secretType === 'TRUTH' ? 'var(--emerald)' : 'var(--crimson)'}`
            }}
          >
            {res.secretType}
          </div>
          <p className="muted" style={{ marginTop: 10, color: '#e9e6f4' }}>
            "{turn.statement}" — <b>{turn.speakerName}</b>
          </p>
        </div>

        <div className={`outcome-banner ${bannerClass}`}>
          <div style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20, fontWeight: 800 }}>
            {headline}
          </div>
          <p className="muted" style={{ color: '#f3f1fa', marginTop: 4 }}>{subline}</p>
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <div className="row-between" style={{ fontSize: 13, fontWeight: 700 }}>
            <span style={{ color: '#6ee7b7' }}>TRUTH: {res.truthVotes} ({truthPct}%)</span>
            <span style={{ color: '#ff3d6e' }}>LIE: {res.lieVotes} ({liePct}%)</span>
          </div>
          <div className="progress-track">
            <div className="progress-truth" style={{ width: `${truthPct}%` }} />
            <div className="progress-lie" style={{ width: `${liePct}%` }} />
          </div>
        </div>

        <div className="voter-chips">
          {Object.entries(turn.votes || {}).map(([uid, choice]) => {
            const voter = room.players?.[uid];
            if (!voter || uid === turn.speakerId) return null;
            const correct = choice === res.secretType;
            return (
              <span key={uid} className={`voter-chip ${correct ? 'ok' : 'bad'}`}>
                {voter.name}: {choice} {correct ? '✓' : '✗'}
              </span>
            );
          })}
        </div>
      </div>

      <div className="card stack">
        <span className="label" style={{ margin: 0 }}>Live Scoreboard</span>
        <div className="player-list">
          {leaderboard.map((p, idx) => (
            <div className="player-row" key={p.id}>
              <div className="player-name">
                <span style={{ color: idx === 0 ? '#ffb800' : '#a49db8', width: 20 }}>
                  #{idx + 1}
                </span>
                <span>{p.name}</span>
                {p.id === playerId && <span className="tag tag-you">YOU</span>}
              </div>
              <span style={{ fontWeight: 800, color: '#ffb800' }}>{p.score || 0} pts</span>
            </div>
          ))}
        </div>

        {isHost ? (
          <button className="btn btn-primary" disabled={busy} onClick={onNextTurn}>
            <Shuffle size={18} />
            {room.remainingTurnIds?.length > 0
              ? `Next Random Player (${room.remainingTurnIds.length} Left)`
              : 'Show Final Winner'}
          </button>
        ) : (
          <p className="muted" style={{ textAlign: 'center' }}>
            Host agle player ki baari start karega...
          </p>
        )}
      </div>
    </div>
  );
}
