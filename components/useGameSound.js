'use client';
import { useEffect, useRef, useState } from 'react';

const preference = 'palabra-sonido';

export default function useGameSound() {
  const context = useRef(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    try { setEnabled(localStorage.getItem(preference) !== 'off'); } catch {}
    return () => { context.current?.close().catch(() => {}); context.current = null; };
  }, []);

  function prepare() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context.current ??= new Audio();
      if (context.current.state !== 'running') context.current.resume().catch(() => {});
    } catch { /* La partida sigue disponible si el navegador bloquea el audio. */ }
  }

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    try { localStorage.setItem(preference, next ? 'on' : 'off'); } catch {}
    if (next) prepare();
    else context.current?.suspend().catch(() => {});
  }

  function play(won) {
    const audio = context.current;
    if (audio?.state !== 'running') return;
    const notes = won ? [523.25, 659.25, 783.99] : [523.25, 659.25];
    notes.forEach((frequency, i) => {
      const start = audio.currentTime + i * 0.105;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.055, start + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.34);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    });
  }

  return { enabled, toggle, prepare, play };
}
