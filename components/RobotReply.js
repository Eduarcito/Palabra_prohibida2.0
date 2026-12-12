'use client';
import { useRef } from 'react';

export default function RobotReply({ turns, thinking, won }) {
  const history = useRef(null);
  const latest = turns.at(-1);
  let message = '¿Qué tengo que adivinar?';
  if (latest) message = won ? `¡${latest.guess}!` : `¿${latest.guess}?`;
  if (thinking) message = 'Estoy pensando…';

  return <div className="robot-panel">
    <div className="empty-chat robot-stage">
      <img className="robot-host" src="/robot.svg" width="190" height="180" alt="" />
      <p className="robot-speech" role="status" aria-live="polite" aria-atomic="true">
        <span>{message}</span>
      </p>
    </div>
    <button className="history-link" type="button" disabled={!latest}
      onClick={() => history.current.showModal()}>Ver mis pistas ({turns.length})</button>
    <dialog ref={history} className="turn-history" aria-label="Mis pistas y respuestas">
      <header><h2>Mis pistas</h2><button type="button" onClick={() => history.current.close()}>Cerrar</button></header>
      <ol>{turns.map(turn => <li key={turn.requestId}>
        <p>{turn.clue}</p><strong>La IA respondió «{turn.guess}»</strong>
      </li>)}</ol>
    </dialog>
  </div>;
}
