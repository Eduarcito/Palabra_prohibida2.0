'use client';
import Icon from './Icon';
import RoomBoard from './RoomBoard';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ensureGuest } from '../lib/browser';
import { clearDraft, readDraft, saveDraft } from '../lib/draft';
import SecretCard from './SecretCard';
import Confetti from './Confetti';
import useGameSound from './useGameSound';

export default function Game({ roomCode }) {
  const sound = useGameSound();
  const gamePath = roomCode ? `/api/rooms?code=${encodeURIComponent(roomCode)}` : '/api/game';
  const [game, setGame] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [clue, setClue] = useState('');
  const sending = useRef(false);
  const pending = useRef(null);
  const input = useRef(null);
  const historyEnd = useRef(null);
  const previous = useRef(null);
  const [celebration, setCelebration] = useState(null);

  const acceptGame = useCallback((next, restore = false) => {
    const prior = previous.current;
    if (prior && (next.roomStage < prior.roomStage || (prior.id === next.id && next.attempts < prior.attempts))) return;
    if (next.roomStage && prior && prior.id !== next.id) restore = true;
    if (previous.current?.id === next.id && previous.current.state === 'active' && next.state === 'won') {
      setCelebration(next.id);
    }
    previous.current = next;
    setGame(next);
    const draft = restore ? readDraft(next.id) : { pending: pending.current };
    if (restore) pending.current = draft.pending || null;
    const saved = pending.current && next.turns.some(turn => turn.requestId === pending.current.requestId);
    if (saved || next.state !== 'active') {
      pending.current = null; setClue(''); clearDraft(next.id);
    } else if (restore) setClue(draft.text || '');
  }, []);

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      await ensureGuest();
      const data = await api(gamePath, roomCode ? {} : { method: 'POST', body: JSON.stringify({ restart: false }) });
      acceptGame(data.game, true);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }, [acceptGame, gamePath, roomCode]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!game) return;
    const sync = async () => {
      if (document.visibilityState !== 'visible' || sending.current) return;
      try { const data = await api(gamePath); if (data.game) acceptGame(data.game); } catch { /* Submission shows actionable errors. */ }
    };
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    const timer = setInterval(sync, 6000);
    return () => { clearInterval(timer); window.removeEventListener('focus', sync); document.removeEventListener('visibilitychange', sync); };
  }, [game?.id, acceptGame, gamePath]);

  useEffect(() => {
    const history = historyEnd.current;
    if (history) history.scrollTop = history.scrollHeight;
  }, [game?.attempts, busy]);

  async function send(event) {
    event.preventDefault();
    if (sending.current || !game || game.state !== 'active' || !clue.trim()) return;
    sending.current = true; setBusy(true); setError('');
    if (sound.enabled) sound.prepare();
    const payload = pending.current?.clue === clue && pending.current?.gameId === game.id
      ? pending.current : { gameId: game.id, requestId: crypto.randomUUID(), expectedAttempts: game.attempts, clue };
    pending.current = payload;
    saveDraft(game.id, clue, payload);
    function acceptSubmission(next) {
      acceptGame(next);
      if (next.turns.some(turn => turn.requestId === payload.requestId)) {
        setError('');
        sound.play(next.state === 'won');
      }
    }
    try {
      const data = await api('/api/clue', { method: 'POST', body: JSON.stringify(payload) });
      acceptSubmission(data.game);
    } catch (error) {
      setError(error.message);
      if (['invalid', 'invalid_clue', 'stale', 'finished'].includes(error.code)) {
        pending.current = null; saveDraft(game.id, clue, null);
      }
      // The database can commit even if its HTTP response is lost.
      try {
        const data = await api(gamePath);
        if (data.game) acceptSubmission(data.game);
      } catch { /* The draft and idempotency key remain available. */ }
    } finally { sending.current = false; setBusy(false); input.current?.focus({ preventScroll: true }); }
  }

  async function restart() {
    if (sending.current) return;
    sending.current = true; setBusy(true); setError('');
    try {
      const data = roomCode
        ? await api('/api/rooms', { method: 'POST', body: JSON.stringify({ action: 'advance', code: roomCode, gameId: game.id }) })
        : await api('/api/game', { method: 'POST', body: JSON.stringify({ restart: true }) });
      clearDraft(game.id); pending.current = null; setClue(''); acceptGame(data.game, true);
    } catch (error) { setError(error.message); }
    finally { sending.current = false; setBusy(false); }
  }

  if (!game) return <main className="loading-panel"><p className="eyebrow">TU PRÓXIMO RETO TE ESPERA</p><h1>{busy ? 'Preparando tu palabra…' : 'Ya casi estamos.'}</h1>{error && <p role="alert">{error}</p>}<button className="button primary" disabled={busy} onClick={load}>{busy ? 'Conectando…' : 'Volver a intentar'}</button>{roomCode && <p><Link href={`/salas?codigo=${encodeURIComponent(roomCode)}`}>Entrar con mi apodo</Link></p>}</main>;
  const finished = game.state !== 'active';
  if (roomCode && game.roomStage === 10 && finished) {
    return <main className="room-finish">
      {celebration === game.id && <Confetti />}
      <p className="eyebrow">10 DE 10 TARJETAS</p>
      <h1>Terminaste la partida.</h1>
      <p>{game.state === 'won' ? 'La IA acertó' : 'Se agotaron las pistas para'} la última palabra: <strong>{game.card.word}</strong>.</p>
      <RoomBoard code={roomCode} gameId={game.participantId} attempts={game.attempts} finalView />
      <Link className="button primary" href="/salas">Volver a salas <Icon name="arrow" /></Link>
    </main>;
  }
  return (
    <main className="game-page">
      {game.state === 'won' && celebration === game.id && <Confetti />}
      <div className="game-title"><div><p className="eyebrow">{roomCode ? `TARJETA ${game.roomStage} DE 10 · SALA CON AMIGOS` : `RONDA ${String(game.roundNumber).padStart(2, '0')} · MODO INDIVIDUAL`}</p><h1>Tu ingenio. <span>Su intuición.</span></h1></div><div className="game-tools"><span className="session-badge"><Icon name="guest" /> Sesión de invitado</span><button className="session-badge sound-toggle" type="button" aria-label="Sonido" aria-pressed={sound.enabled} onClick={sound.toggle}><Icon name={sound.enabled ? 'volume' : 'mute'} /> {sound.enabled ? 'Sonido activado' : 'Sonido silenciado'}</button></div></div>
      <div className="game-grid">
        <aside><SecretCard {...game.card} number={game.card.id + 1} /><p className="privacy-note">La IA solo recibe tus pistas y sus respuestas anteriores. Tu tarjeta es un secreto.</p><div className="attempts" aria-label={`${game.remaining} pistas restantes`}><div className="attempt-dots" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <span key={i} className={i < game.attempts ? 'used' : ''} />)}</div><span>{game.attempts} de 5 pistas usadas</span></div>{roomCode && <RoomBoard code={roomCode} gameId={game.participantId} attempts={game.attempts} />}</aside>
        <section className="conversation" aria-label="Conversación con la IA">
          <div className="conversation-header"><h2><span aria-hidden="true"><Icon name="spark" /></span> Adiviná, IA</h2><span>{finished ? 'Ronda terminada' : `Te quedan ${game.remaining} ${game.remaining === 1 ? 'pista' : 'pistas'}`}</span></div>
          <div ref={historyEnd} className="chat-history" role="log" aria-label="Historial de pistas y respuestas" aria-live="polite">
            {!game.turns.length && <div className="empty-chat"><span className="ai-orb" aria-hidden="true"><Icon name="spark" /></span><h3>Una buena pista lo cambia todo.</h3><p>Buscá una conexión inesperada. Yo intento adivinar la palabra; vos ponés el ingenio.</p></div>}
            {game.turns.map(turn => <div className="turn" key={turn.requestId}><div className="clue-bubble"><span>VOS · PISTA {turn.number}</span><p>{turn.clue}</p></div><div className="guess-bubble"><span className="guess-symbol" aria-hidden="true"><Icon name="spark" /></span><div><span>LA IA PIENSA EN…</span><p>{turn.guess}<span aria-hidden="true">{game.state === 'won' && turn.number === game.attempts ? <Icon name="check" /> : '?'}</span></p></div></div></div>)}
            {busy && <p className="thinking" role="status"><Icon name="spark" /> La IA está conectando tus ideas…</p>}
          </div>
          {finished ? <div className={`result ${game.state}`} role="status"><span className="eyebrow">{game.state === 'won' ? '¡LO CONSEGUISTE!' : 'SE TERMINARON LAS PISTAS'}</span><h2>{game.state === 'won' ? 'Tu ingenio ganó esta ronda.' : 'Esta vez no conectamos.'}</h2><p>{game.state === 'won' ? `La IA adivinó «${game.card.word}» en ${game.attempts} ${game.attempts === 1 ? 'pista' : 'pistas'}.` : `La palabra era «${game.card.word}». Otra tarjeta, otra oportunidad.`}</p><button className="button primary" onClick={restart} disabled={busy}>{roomCode ? `Siguiente tarjeta · ${game.roomStage + 1} de 10` : 'Volvé a jugar'} <Icon name={roomCode ? 'arrow' : 'restart'} /></button></div> : <form className="clue-form" onSubmit={send}><label htmlFor="clue">Escribí tu pista</label><input type="text" enterKeyHint="send" ref={input} id="clue" value={clue} maxLength={160} disabled={busy} aria-describedby={error ? 'clue-help clue-error' : 'clue-help'} placeholder="Pensá en algo que solo vos conectarías…" onChange={event => { setClue(event.target.value); pending.current = null; saveDraft(game.id, event.target.value, null); }} /><div className="form-actions"><span id="clue-help">{[...clue].length}/160 · Sin las palabras prohibidas</span><button className="button primary" type="submit" disabled={busy || !clue.trim()}>{busy ? 'Pensando…' : 'Enviar pista'} <span aria-hidden="true"><Icon name="send" /></span></button></div></form>}
          {error && <p id="clue-error" className="game-error" role="alert">{error}</p>}
        </section>
      </div>
      <p className="save-note">Tu ronda se guarda automáticamente. Podés recargar y seguir desde este navegador.</p>
    </main>
  );
}
