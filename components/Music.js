'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

const Music = createContext(null);

export function MusicProvider({ children }) {
  const audio = useRef(null);
  const wanted = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  function play() {
    setFailed(false);
    audio.current.play().catch(error => {
      if (error.name === 'AbortError') return;
      wanted.current = false;
      setFailed(true);
    });
  }

  function toggle() {
    wanted.current = !wanted.current;
    if (wanted.current) play();
    else audio.current.pause();
  }

  useEffect(() => {
    function visibility() {
      if (document.hidden) audio.current.pause();
      else if (wanted.current) play();
    }
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);

  return <Music.Provider value={{ playing, toggle, failed }}>
    <audio ref={audio} src="/audio/misterio.wav" loop preload="none"
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} />
    {children}
  </Music.Provider>;
}

export default function MusicButton() {
  const { playing, toggle, failed } = useContext(Music);
  return <div className="music-control">
    <button type="button" aria-label="Música de fondo" aria-pressed={playing} onClick={toggle}>
      <Icon name={playing ? 'pause' : 'music'} /> {playing ? 'Pausar música' : 'Activar música'}
    </button>
    {failed && <small role="status">Intentá reproducirla de nuevo.</small>}
  </div>;
}
