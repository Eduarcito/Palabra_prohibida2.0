import test from 'node:test';
import assert from 'node:assert/strict';
import { rankScores } from '../lib/ranking.js';

test('clasifica a todos los finalistas por aciertos y pistas, con empates y jugadores pendientes', () => {
  const rows = [['Ana',10,8,17],['Beto',10,9,19],['Diego',10,9,20],['Luz',10,9,19],['Paz',10,0,50],['Sol',4,4,4]];
  const scores = rows.map(([nickname,completed,wins,attempts]) => ({ game_id:nickname, nickname, completed, wins, attempts }));
  assert.deepEqual(rankScores(scores).map(s => [s.nickname,s.place]), [['Beto',1],['Luz',1],['Diego',3],['Ana',4],['Paz',5],['Sol',null]]);
});
