import test from 'node:test';
import assert from 'node:assert/strict';
import { rankScores } from '../lib/ranking.js';

test('solo clasifican los aciertos, en menos pistas, con puesto compartido', () => {
  const rows = [['A','active',0],['B','won',4],['C','lost',5],['D','won',2],['E','won',2]];
  const scores = rows.map(([nickname,state,attempts]) => ({ game_id:nickname, nickname, state, attempts }));
  assert.deepEqual(rankScores(scores).map(s => [s.nickname,s.place]), [['D',1],['E',1],['B',3],['A',null],['C',null]]);
});
