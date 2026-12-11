import test from 'node:test';
import assert from 'node:assert/strict';
import { requestGuess, guessInput } from '../lib/ai.js';

test('la IA solo recibe pistas, conjeturas e instrucciones; nunca la tarjeta', async () => {
  const history = [{ clue: 'Una torre costera', guess: 'faro', card_id: 0, word: 'volcán', forbidden: ['lava'], art: 'secret' }];
  let body;
  const answer = await requestGuess(history, 'Tiene un cráter', { key: 'test-key', model: 'test-model', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    body = JSON.parse(options.body);
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'Volcán' }] }] });
  } });
  assert.equal(answer, 'volcán');
  assert.deepEqual(body.input, guessInput(history, 'Tiene un cráter'));
  assert.equal(body.store, false);
  for (const secret of ['volcán', 'lava', 'card_id', 'forbidden', '"art"', 'test-key']) assert.ok(!JSON.stringify(body).includes(secret), secret);
});
test('fallos HTTP, respuestas incompletas y respuestas no válidas tienen mensaje recuperable', async () => {
  for (const response of [new Response('', { status: 429 }), Response.json({ status: 'incomplete' }), Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'Creo que es un volcán' }] }] })]) {
    await assert.rejects(requestGuess([], 'Una pista', { key: 'test', model: 'test', fetchImpl: async () => response }), e => e.code === 'ai_failed');
  }
});
