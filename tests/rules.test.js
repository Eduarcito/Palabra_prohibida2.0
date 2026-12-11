import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../lib/cards.js';
import { validateClue, parseGuess, roundState } from '../lib/rules.js';

const card = CARDS[0];
test('la primera tarjeta y las cinco tarjetas distintas cumplen la demo', () => {
  assert.equal(card.word, 'volcán');
  assert.deepEqual(card.forbidden, ['lava', 'montaña', 'fuego']);
  assert.equal(new Set(CARDS.map(c => c.word)).size, 5);
  for (const c of CARDS) assert.equal(c.forbidden.length, 3);
});
test('rechaza objetivo y prohibidas ignorando tildes, mayúsculas y puntuación', () => {
  for (const clue of ['VOLCAN', '¡Volcán!', 'Tiene LÁVA.', 'una MONTANA', 'FueGo', 'volca\u0301n', 'lava-faro']) {
    assert.ok(validateClue(clue, card).error, clue);
  }
});
test('acepta palabras completas diferentes y la pista de Izalco', () => {
  for (const clue of ['lavadora', 'montañista', 'El de Izalco fue conocido como el Faro del Pacífico', 'a']) {
    assert.equal(validateClue(clue, card).clue, clue);
  }
});
test('exige una palabra y entre 1 y 160 caracteres', () => {
  for (const clue of ['', '   ', '123', '🌋 !?', null, {}, 'a'.repeat(161), ' '.repeat(160) + 'a']) {
    assert.ok(validateClue(clue, card).error);
  }
  assert.equal(validateClue('a'.repeat(160), card).clue.length, 160);
});
test('solo acepta una conjetura y reconoce acentos', () => {
  assert.equal(parseGuess(' «VOLCÁN». '), 'volcán');
  for (const guess of ['', 'un volcán', 'Creo que es volcán', null, '123']) assert.throws(() => parseGuess(guess));
  assert.equal(roundState(1, 'VOLCAN', 'volcán'), 'won');
});
test('permite acertar en la quinta pista y pierde solo si no acertó', () => {
  assert.equal(roundState(4, 'faro', 'volcán'), 'active');
  assert.equal(roundState(5, 'volcán', 'volcán'), 'won');
  assert.equal(roundState(5, 'faro', 'volcán'), 'lost');
});
