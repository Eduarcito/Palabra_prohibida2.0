'use client';
import { useEffect, useState } from 'react';
import { browserSupabase } from '../lib/browser';
import { rankScores } from '../lib/ranking';



export default function RoomBoard({ code, gameId, attempts, finalView = false }) {
  const [scores, setScores] = useState([]);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const db = browserSupabase();
    let active = true;
    let request = 0;
    async function refresh() {
      const seq = ++request;
      const { data, error } = await db.from('room_scores').select('game_id,nickname,completed,wins,attempts').eq('room_code', code);
      if (!active || seq !== request) return;
      setError(Boolean(error));
      if (!error) setScores(rankScores(data));
    }
    const channel = db.channel(`scores-${code}`).on('postgres_changes', {
      event: '*', schema: 'public', table: 'room_scores', filter: `room_code=eq.${code}`,
    }, refresh).subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => { active = false; clearInterval(timer); db.removeChannel(channel); };
  }, [code, attempts]);

  return <section className="room-board" aria-label="Marcador de sala">
    <header><div><p className="eyebrow">CÓDIGO DE SALA</p><strong>{code}</strong></div>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); }
      }}>{copied ? 'Código copiado' : 'Copiar código'}</button></header>
    <h2>{finalView ? (scores.length && scores.every(s => s.completed === 10) ? 'Ranking final' : 'Ranking en vivo') : 'Marcador'}</h2>
    {finalView && <p>Más aciertos primero. A igual cantidad, gana quien usó menos pistas. Los puestos se actualizan cuando terminan tus amigos.</p>}
    {error && <p role="status">Reconectando el marcador…</p>}
    <ol aria-live="polite">{scores.map(s => <li key={s.game_id}>
      <b>{s.place ? `${s.place}. ` : ''}{s.nickname}{s.game_id === gameId ? ' (vos)' : ''}</b>
      <span>{s.completed === 10 ? 'Terminó' : `${s.completed}/10 terminadas`} · {s.wins} {s.wins === 1 ? 'acierto' : 'aciertos'} · {s.attempts} {s.attempts === 1 ? 'pista' : 'pistas'}</span>
    </li>)}</ol>
  </section>;
}
