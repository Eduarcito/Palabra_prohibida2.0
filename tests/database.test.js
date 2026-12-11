import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

let db;
const alice = randomUUID(), bob = randomUUID();
before(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated, anon, service_role;
    insert into auth.users values ('${alice}'), ('${bob}');
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/202612110001_individual_rounds.sql', import.meta.url), 'utf8'));
});
after(async () => { await db?.close(); });
async function rpc(name, args) {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await db.query(`select public.${name}(${placeholders}) as result`, args);
  return rows[0].result;
}

test('inicio y recuperación son idempotentes y usan volcán primero', async () => {
  const g = await rpc('start_game', [alice, false]);
  const same = await rpc('start_game', [alice, false]);
  const tab = await rpc('start_game', [alice, true]);
  assert.equal(g.id, same.id);
  assert.equal(g.id, tab.id);
  assert.equal(g.card_id, 0);
  assert.equal(g.attempts, 0);
});

test('RLS oculta partidas ajenas y bloquea escrituras y RPC desde el navegador', async () => {
  await rpc('start_game', [bob, false]);
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${alice}';`);
  try {
    const { rows } = await db.query('select * from public.games');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].owner_id, alice);
    await assert.rejects(db.query('update public.games set attempts = 4'), /permission denied/);
    await assert.rejects(rpc('start_game', [bob, true]), /permission denied/);
    await assert.rejects(rpc('claim_turn', [alice, rows[0].id, randomUUID(), 0, 'pista']), /permission denied/);
    await assert.rejects(rpc('finish_turn', [alice, rows[0].id, randomUUID(), randomUUID(), 'volcán', true]), /permission denied/);
  } finally { await db.exec('reset role'); }
});

test('duplicados, dos pestañas y reintentos guardan exactamente un turno', async () => {
  const g = await rpc('start_game', [alice, false]);
  const id = randomUUID();
  const claim = await rpc('claim_turn', [alice, g.id, id, 0, 'El de Izalco fue conocido como el Faro del Pacífico']);
  assert.equal((await rpc('claim_turn', [alice, g.id, id, 0, 'pista'])).error, 'busy');
  assert.equal((await rpc('claim_turn', [alice, g.id, randomUUID(), 0, 'otra'])).error, 'busy');
  assert.equal((await rpc('claim_turn', [bob, g.id, randomUUID(), 0, 'otra'])).error, 'not_found');
  const saved = await rpc('finish_turn', [alice, g.id, id, claim.lease, 'faro', false]);
  assert.equal(saved.game.attempts, 1);
  const replay = await rpc('finish_turn', [alice, g.id, id, claim.lease, 'volcán', true]);
  assert.equal(replay.replay, true);
  assert.equal(replay.game.state, 'active');
  assert.equal(replay.game.turns.length, 1);
  assert.equal((await rpc('claim_turn', [alice, g.id, id, 0, 'pista'])).replay, true);
  assert.equal((await rpc('claim_turn', [alice, g.id, randomUUID(), 0, 'otra'])).error, 'stale');
  assert.deepEqual((await rpc('start_game', [alice, false])).turns, saved.game.turns);
});

test('un fallo de IA libera la reserva sin consumir y una reserva vencida no sobrescribe', async () => {
  const g = await rpc('start_game', [alice, false]);
  const id = randomUUID();
  const failed = await rpc('claim_turn', [alice, g.id, id, 1, 'Tiene un cráter']);
  await rpc('release_turn', [alice, g.id, failed.lease]);
  assert.equal((await rpc('start_game', [alice, false])).attempts, 1);
  const retry = await rpc('claim_turn', [alice, g.id, id, 1, 'Tiene un cráter']);
  assert.ok(retry.lease);
  await db.query("update public.games set lease_until = now() - interval '1 minute' where id = $1", [g.id]);
  const recovered = await rpc('claim_turn', [alice, g.id, id, 1, 'Tiene un cráter']);
  assert.notEqual(recovered.lease, retry.lease);
  assert.equal((await rpc('finish_turn', [alice, g.id, id, retry.lease, 'luna', false])).error, 'stale');
  await rpc('release_turn', [alice, g.id, recovered.lease]);
});

test('victoria en quinta pista, derrota en quinta y rotación de tarjetas', async () => {
  for (const owner of [alice, bob]) {
    let g = await rpc('start_game', [owner, false]);
    while (g.attempts < 5) {
      const id = randomUUID();
      const claim = await rpc('claim_turn', [owner, g.id, id, g.attempts, 'Una pista válida']);
      const won = owner === alice && g.attempts === 4;
      g = (await rpc('finish_turn', [owner, g.id, id, claim.lease, won ? 'volcán' : 'faro', won])).game;
    }
    assert.equal(g.state, owner === alice ? 'won' : 'lost');
    assert.equal(g.turns.length, 5);
    assert.equal((await rpc('claim_turn', [owner, g.id, randomUUID(), 5, 'otra'])).error, 'finished');
    assert.equal((await rpc('start_game', [owner, false])).id, g.id);
    const next = await rpc('start_game', [owner, true]);
    assert.equal(next.card_id, 1);
    assert.equal(next.attempts, 0);
  }
});
