import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ANIME_CARDS } from '../lib/anime.js';
import { getRoundCard } from '../lib/cards.js';
import { parseGuess, validateClue } from '../lib/rules.js';
import { submitClue } from '../lib/turns.js';

test('dos títulos y dieciocho personajes, cada tarjeta con tres prohibidas y su ilustración', async () => {
  assert.equal(ANIME_CARDS.length, 20);
  assert.equal(new Set(ANIME_CARDS.map(c => c.word)).size, 20);
  for (const title of ['Jujutsu Kaisen','Kimetsu no Yaiba']) {
    const cards = ANIME_CARDS.filter(c => c.series === title);
    assert.equal(cards.filter(c => c.kind === 'serie').length, 1);
    assert.equal(cards.filter(c => c.kind === 'personaje').length, 9);
  }
  for (const [i, card] of ANIME_CARDS.entries()) {
    assert.equal(getRoundCard({ card_id: 35 + i, round_number: i+1 }), card);
    assert.equal(new Set(card.forbidden).size, 3);
    for (const name of [card.word, ...card.aliases, ...card.forbidden]) {
      assert.ok(validateClue('Recuerda a ' + name.toUpperCase(), card).error);
    }
    const slug = card.word.toLowerCase().replaceAll(' ', '-');
    assert.equal(card.image, `/tarjetas/anime/${slug}.webp`);
    const image = await readFile(new URL('../public' + card.image, import.meta.url));
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  }
});

test('la respuesta Demon Slayer gana en la tarjeta Kimetsu no Yaiba y se guarda completa', async () => {
  const game = { id: crypto.randomUUID(), card_id: 45, turns: [] };
  const repository = {
    get: async () => game, claim: async () => ({ game, lease: 'lease' }),
    finish: async (_, id, request, lease, answer, won) => ({ game: { id, answer, won } }),
  };
  const body = { gameId: game.id, requestId: crypto.randomUUID(), expectedAttempts: 0, clue: 'El protagonista vendía carbón.' };
  const result = await submitClue('owner', body, repository, async (_, clue, anime) => parseGuess('Demon Slayer', anime));
  assert.equal(result.answer, 'Demon Slayer');
  assert.equal(result.won, true);
  const fullTitle = await submitClue('owner', body, repository, async (_, clue, anime) => parseGuess('Demon Slayer: Kimetsu no Yaiba', anime));
  assert.equal(fullTitle.won, true);
  assert.throws(() => parseGuess('Demon Slayer'));
});
