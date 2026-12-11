// Real services only. Creates two anonymous test identities and plays one round.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

try { process.loadEnvFile('.env.local'); } catch { /* CI can inject configuration. */ }
const base = process.argv[2];
const expectedCommit = process.argv[3];
if (!base || !/^https?:\/\//.test(base)) throw new Error('Uso: node scripts/smoke-live.mjs URL [SHA completo]');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Configurá las variables públicas en .env.local; no pegues claves en el chat.');
const clients = [0, 1].map(() => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
const pass = message => console.log(`OK · ${message}`);

async function api(path, token, body) {
  const response = await fetch(new URL(path, base), {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json();
  return { status: response.status, ...data };
}

try {
  const version = await api('/api/version');
  assert.equal(version.status, 200, 'La versión pública no está disponible.');
  if (expectedCommit) assert.equal(version.commit, expectedCommit, 'El despliegue no corresponde al commit esperado.');
  pass(`Versión ${version.commit}`);
  const home = await fetch(base).then(r => r.text());
  assert.ok(home.includes('Conseguí que la IA adivine tu palabra en cinco pistas, sin usar las tres palabras prohibidas'));
  assert.ok(home.includes('<title>La palabra prohibida</title>'));
  pass('Portada y metadatos');
  assert.equal((await api('/api/game')).status, 401);
  pass('La API rechaza peticiones sin identidad');

  const tokens = [];
  for (const client of clients) {
    const { data, error } = await client.auth.signInAnonymously();
    if (error || !data.session) throw new Error(`Auth anónima no disponible (${error?.code || 'sin sesión'}). Revisá Anonymous Sign-Ins.`);
    tokens.push(data.session.access_token);
  }
  pass('Dos identidades anónimas reales');
  let response = await api('/api/game', tokens[0], { restart: false });
  assert.equal(response.status, 200, response.error);
  let game = response.game;
  assert.equal(game.card.word, 'volcán');
  assert.equal(game.attempts, 0);
  const initial = { gameId: game.id, requestId: randomUUID(), expectedAttempts: 0, clue: 'VOLCAN' };
  assert.equal((await api('/api/clue', tokens[0], initial)).status, 400);
  assert.equal((await api('/api/game', tokens[0])).game.attempts, 0);
  pass('Pista prohibida rechazada sin consumir');

  const foreign = await clients[1].from('games').select('id,turns').eq('id', game.id);
  assert.equal(foreign.error, null);
  assert.deepEqual(foreign.data, []);
  const write = await clients[1].from('games').update({ attempts: 5 }).eq('id', game.id);
  assert.ok(write.error);
  const rpc = await clients[1].rpc('start_game', { p_owner: game.id, p_restart: false });
  assert.ok(rpc.error);
  assert.equal((await api('/api/clue', tokens[1], { ...initial, clue: 'Una pista válida' })).status, 404);
  pass('RLS real: otro usuario no lee el historial ni escribe ni usa RPC de servidor');

  const first = { ...initial, requestId: randomUUID(), clue: 'El de Izalco fue conocido como el Faro del Pacífico' };
  const simultaneous = await Promise.all([api('/api/clue', tokens[0], first), api('/api/clue', tokens[0], first)]);
  response = simultaneous.find(r => r.status === 200);
  assert.ok(response, simultaneous.map(r => r.error || r.status).join(' | '));
  game = response.game;
  assert.equal(game.attempts, 1);
  const replay = await api('/api/clue', tokens[0], first);
  assert.equal(replay.status, 200, replay.error);
  assert.equal(replay.game.attempts, 1);
  assert.equal(replay.game.turns.length, 1);
  pass(`IA real respondió «${game.turns[0].guess}»; duplicado contó una sola vez`);
  const restored = await api('/api/game', tokens[0]);
  assert.deepEqual(restored.game, game);
  const own = await clients[0].from('games').select('attempts,turns').eq('id', game.id).single();
  assert.equal(own.data?.attempts, 1);
  assert.deepEqual(own.data.turns, game.turns);
  pass('La misma ronda e historial se recuperan desde Supabase');

  const clues = ['Tiene un cráter y puede hacer erupción', 'El de Santa Ana es el Ilamatepec', 'Expulsa ceniza desde el interior de la Tierra', 'El Vesubio y el Etna son ejemplos'];
  for (const clue of clues) {
    if (game.state !== 'active') break;
    response = await api('/api/clue', tokens[0], { gameId: game.id, requestId: randomUUID(), expectedAttempts: game.attempts, clue });
    assert.equal(response.status, 200, response.error);
    game = response.game;
    pass(`Pista ${game.attempts}: «${game.turns.at(-1).guess}»`);
  }
  assert.notEqual(game.state, 'active');
  assert.ok(game.attempts <= 5);
  assert.equal((await api('/api/game', tokens[0])).game.state, game.state);
  const next = await api('/api/game', tokens[0], { restart: true });
  assert.equal(next.game.card.word, 'pupusa');
  assert.equal(next.game.attempts, 0);
  pass(`Ronda terminada (${game.state}) y siguiente tarjeta disponible`);
  console.log('PRUEBA REAL DE API COMPLETADA. Falta la comprobación visual del navegador si no se hizo.');
} catch (error) {
  // Assertions only contain public game data; never serialize clients or tokens.
  console.error(`FALLÓ · ${error.message}`);
  process.exitCode = 1;
}
