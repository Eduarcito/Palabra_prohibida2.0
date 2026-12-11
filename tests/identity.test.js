import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyIdentity } from '../lib/identity.js';
import { errorResponse, GameError, readBody } from '../lib/errors.js';

test('rechaza peticiones sin Bearer y verifica tokens con Auth', async () => {
  const request = header => new Request('https://game.test/api/game', { headers: header ? { authorization: header } : {} });
  const auth = { getUser: async token => ({ data: { user: token === 'valid' ? { id: 'verified-owner' } : null }, error: null }) };
  await assert.rejects(verifyIdentity(request(), auth), e => e.status === 401);
  await assert.rejects(verifyIdentity(request('Bearer forged'), auth), e => e.status === 401);
  assert.equal((await verifyIdentity(request('Bearer valid'), auth)).owner, 'verified-owner');
});
test('errores son privados y no exponen mensajes de servicios', async () => {
  const response = errorResponse(new Error('secret-token-and-database-row'));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.doesNotMatch(await response.text(), /secret-token/);
  assert.equal(errorResponse(new GameError('Entrá', 401)).status, 401);
});
test('rechaza JSON mal formado y solicitudes demasiado largas', async () => {
  for (const body of ['{', 'null', '[]', 'x'.repeat(2049)]) {
    await assert.rejects(readBody(new Request('https://game.test', { method: 'POST', body })), GameError);
  }
});
