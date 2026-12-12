'use client';
import { useRef, useState } from 'react';
import { PlayLink, useStartGameMusic } from './Music';
import { useRouter } from 'next/navigation';
import { api, ensureGuest } from '../lib/browser';
import Icon from './Icon';

export default function RoomLobby({ initialCode, anime }) {
  const startMusic = useStartGameMusic();
  const router = useRouter();
  const creation = useRef(null);
  const submitting = useRef(false);
  const [join, setJoin] = useState(Boolean(initialCode));
  const [name, setName] = useState('');
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function enter(event) {
    event.preventDefault();
    if (submitting.current) return;
    startMusic();
    submitting.current = true;
    setBusy(true); setError('');
    try {
      await ensureGuest();
      creation.current ??= crypto.randomUUID();
      const data = await api('/api/rooms', { method: 'POST', body: JSON.stringify({
        nickname: name, edition: anime ? 'anime' : 'classic', action: join ? 'join' : 'create', code, creationId: creation.current,
      }) });
      router.push(`/salas/${data.code}`);
    } catch (err) {
      setError(err.message); setBusy(false); submitting.current = false;
    }
  }
  return <main className="room-lobby">
    {anime && <p className="eyebrow">ESPECIAL DE ANIME</p>}
    <h1>Jugá con <span>amigos.</span></h1>
    <p>Jugá las mismas diez tarjetas que tus amigos, a tu ritmo y con pistas privadas. Gana quien consiga más aciertos. Si empatan, cuenta quién usó menos pistas.</p>
    <form onSubmit={enter} className="room-form">
      <div className="room-modes">{['Crear sala','Entrar con código'].map((label, i) =>
        <button key={label} type="button" disabled={busy} aria-pressed={join === Boolean(i)} onClick={() => { setJoin(Boolean(i)); setError(''); }}>{label}</button>)}</div>
      <label>Tu apodo<input required maxLength={24} autoComplete="nickname" value={name} onChange={e => setName(e.target.value)} /></label>
      {join && <label>Código de sala<input required maxLength={8} minLength={8} autoCapitalize="characters" spellCheck={false} value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label>}
      {error && <p role="alert">{error}</p>}
      <button className="button primary" disabled={busy || !name.trim()}>{busy ? 'Entrando…' : join ? 'Entrá a la sala' : 'Creá tu sala'} <Icon name="arrow" /></button>
    </form>
    <PlayLink href={anime ? '/jugar?mazo=anime' : '/jugar'}>Jugar solo</PlayLink>
  </main>;
}
