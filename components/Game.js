'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, ensureGuest } from '../lib/browser';
import SecretCard from './SecretCard';

export default function Game() {
  const [game, setGame] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      await ensureGuest();
      const data = await api('/api/game', { method: 'POST', body: JSON.stringify({ restart: false }) });
      setGame(data.game);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!game) return <main className="loading-panel"><p className="eyebrow">TU PRÓXIMO RETO TE ESPERA</p><h1>{busy ? 'Preparando tu palabra…' : 'Ya casi estamos.'}</h1>{error && <p role="alert">{error}</p>}<button className="button primary" disabled={busy} onClick={load}>{busy ? 'Conectando…' : 'Volver a intentar'}</button></main>;
  return <main className="game-page"><div className="game-title"><div><p className="eyebrow">RONDA {String(game.roundNumber).padStart(2, '0')} · MODO INDIVIDUAL</p><h1>Tu ingenio. <span>Su intuición.</span></h1></div><span className="session-badge">● Sesión de invitado</span></div><div className="game-grid"><aside><SecretCard {...game.card} number={game.card.id + 1} /><p className="privacy-note">La IA solo recibe tus pistas y sus respuestas anteriores. Tu tarjeta es un secreto.</p></aside><section className="conversation" aria-label="Conversación con la IA"><div className="conversation-header"><h2><span aria-hidden="true">✳</span> Adiviná, IA</h2><span>{game.remaining} pistas disponibles</span></div><div className="empty-chat"><span className="ai-orb" aria-hidden="true">✳</span><h3>Una buena pista lo cambia todo.</h3><p>Tu palabra ya está guardada. Pensá cómo describirla sin decir lo obvio.</p></div></section></div></main>;
}
