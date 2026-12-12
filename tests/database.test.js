import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { submitClue } from '../lib/turns.js';
import { GameError } from '../lib/errors.js';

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
  await db.exec('create publication supabase_realtime');
  await db.exec(await readFile(new URL('../supabase/migrations/202612120001_rooms.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/202612120002_ten_cards.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/202612120003_anime.sql', import.meta.url), 'utf8'));
});
after(async () => { await db?.close(); });
async function rpc(name, args) {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await db.query(`select public.${name}(${placeholders}) as result`, args);
  return rows[0].result;
}

test('dos invitados comparten tarjeta y marcador, conservan su ronda individual y sus pistas privadas', async () => {
  const players = [randomUUID(), randomUUID(), randomUUID()];
  for (const id of players) await db.query('insert into auth.users values ($1)', [id]);
  const [host, guest, outsider] = players;
  const solo = await rpc('start_game', [host, false]);
  const creation = randomUUID();
  const first = await rpc('enter_room', [host, 'Ana', null, creation, 20]);
  const retry = await rpc('enter_room', [host, 'Ana', null, creation, 0]);
  assert.equal(first.id, retry.id);
  const second = await rpc('enter_room', [guest, 'Luz', first.room_code, null, null]);
  assert.equal(second.card_id, first.card_id);
  assert.equal((await rpc('enter_room', [guest, 'Luz', first.room_code, null, null])).id, second.id);
  assert.equal((await rpc('start_game', [host, false])).id, solo.id);
  const request = randomUUID();
  const claim = await rpc('claim_turn', [host, first.id, request, 0, 'Una pista privada']);
  await rpc('finish_turn', [host, first.id, request, claim.lease, 'libro', true]);
  for (const player of [guest, outsider]) {
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${player}';`);
    try {
      const scores = (await db.query('select * from public.room_scores')).rows;
      assert.equal(scores.length, player === guest ? 2 : 0);
      if (player === guest) {
        const score = scores.find(s => s.nickname === 'Ana');
        assert.equal(score.state, 'won');
        assert.equal(score.attempts, 1);
        assert.deepEqual(Object.keys(score).sort(), ['attempts','completed','game_id','nickname','room_code','state','wins']);
      }
      assert.equal((await db.query('select * from public.games where id = $1', [first.id])).rows.length, 0);
      await assert.rejects(db.exec('update public.room_scores set attempts = 0'), /permission denied/);
    } finally { await db.exec('reset role'); }
  }
});

test('inicio y recuperación son idempotentes y usan volcán primero', async () => {
  const g = await rpc('start_game', [alice, false]);
  const same = await rpc('start_game', [alice, false]);
  const tab = await rpc('start_game', [alice, true]);
  assert.equal(g.id, same.id);
  assert.equal(g.id, tab.id);
  assert.equal(g.card_id, 0);
  assert.equal(g.attempts, 0);
});

test('diez tarjetas compartidas a ritmos distintos, con avance idempotente y puntajes acumulados', async () => {
  const players = [randomUUID(), randomUUID()];
  for (const id of players) await db.query('insert into auth.users values ($1)', [id]);
  const first = await rpc('enter_room', [players[0], 'Sol', null, randomUUID(), 16]);
  const code = first.room_code;
  const guest = await rpc('enter_room', [players[1], 'Luz', code, null, null]);
  const decks = [];
  for (const initial of [first, guest]) {
    let g = initial;
    const deck = [];
    for (let stage = 1; stage <= 10; stage++) {
      assert.equal(g.room_stage, stage);
      deck.push(g.card_id);
      const advance = () => rpc('advance_room', [g.owner_id, code, g.id]);
      assert.equal((await advance()).id, g.id);
      const won = stage > 1;
      for (let i = 0; i < (won ? 1 : 5); i++) {
        const request = randomUUID();
        const claim = await rpc('claim_turn', [g.owner_id, g.id, request, i, 'Una pista privada']);
        await rpc('finish_turn', [g.owner_id, g.id, request, claim.lease, 'ejemplo', won]);
      }
      const next = await advance();
      assert.equal((await advance()).id, next.id);
      if (stage === 10) assert.equal(next.id, g.id);
      g = next;
    }
    assert.equal(new Set(deck).size, 10);
    decks.push(deck);
    const { rows } = await db.query('select wins, completed, attempts from public.room_scores where game_id = $1', [initial.id]);
    assert.deepEqual(rows[0], { wins: 9, completed: 10, attempts: 14 });
    if (initial === first) assert.equal((await rpc('enter_room', [players[1], 'Luz', code, null, null])).room_stage, 1);
  }
  assert.deepEqual(decks[0], decks[1]);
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

test('recorrido del servidor: invalidez, fallo de IA, simultaneidad, reintento y recuperación', async () => {
  const owner = randomUUID();
  await db.query('insert into auth.users values ($1)', [owner]);
  const g = await rpc('start_game', [owner, false]);
  const repository = {
    get: async (owner, id) => (await db.query('select * from public.games where id = $1 and owner_id = $2', [id, owner])).rows[0],
    claim: (...args) => rpc('claim_turn', args),
    finish: (...args) => rpc('finish_turn', args),
    release: (...args) => rpc('release_turn', args),
  };
  const payload = { gameId: g.id, requestId: randomUUID(), expectedAttempts: 0, clue: 'VOLCAN' };
  let calls = 0;
  const guess = async () => { calls++; return 'faro'; };
  await assert.rejects(submitClue(owner, payload, repository, guess), e => e.code === 'invalid_clue');
  assert.equal(calls, 0);
  assert.equal((await repository.get(owner, g.id)).attempts, 0);
  payload.clue = 'El de Izalco fue conocido como el Faro del Pacífico';
  await assert.rejects(submitClue(owner, payload, repository, async () => { throw new GameError('IA caída', 502, 'ai_failed'); }), e => e.code === 'ai_failed');
  assert.equal((await repository.get(owner, g.id)).attempts, 0);
  let unblock, started;
  const began = new Promise(resolve => { started = resolve; });
  const first = submitClue(owner, payload, repository, async (history, clue) => {
    calls++; assert.deepEqual(history, []); assert.equal(clue, payload.clue);
    started(); return new Promise(resolve => { unblock = resolve; });
  });
  await began;
  await assert.rejects(submitClue(owner, payload, repository, guess), e => e.code === 'busy');
  await assert.rejects(submitClue(owner, { ...payload, requestId: randomUUID() }, repository, guess), e => e.code === 'busy');
  unblock('faro');
  const saved = await first;
  assert.equal(saved.attempts, 1);
  const replay = await submitClue(owner, payload, repository, guess);
  assert.equal(replay.attempts, 1);
  assert.equal(calls, 1);
  assert.deepEqual((await rpc('start_game', [owner, false])).turns, saved.turns);
  await assert.rejects(submitClue(bob, payload, repository, guess), e => e.status === 404);
  await assert.rejects(submitClue(owner, { ...payload, requestId: randomUUID() }, repository, guess), e => e.code === 'stale');
  await db.exec('set role service_role');
  try {
    const won = await submitClue(owner, { ...payload, requestId: randomUUID(), expectedAttempts: 1, clue: 'Tiene un cráter y hace erupción' }, repository, async () => 'VOLCAN');
    assert.equal(won.state, 'won');
    assert.equal(won.attempts, 2);
  } finally { await db.exec('reset role'); }
});

test('ediciones independientes y sala de anime con diez tarjetas distintas y al menos un título', async () => {
  const owner = randomUUID();
  await db.query('insert into auth.users values ($1)', [owner]);
  const solo = await rpc('start_game', [owner,false]);
  let anime = await rpc('start_edition', [owner,false,true]);
  assert.equal(anime.card_id,35);
  assert.equal((await rpc('start_game',[owner,false])).id, solo.id);
  assert.equal((await rpc('start_edition',[owner,true,true])).id, anime.id);
  let room = await rpc('enter_room',[owner,'Ana',null,randomUUID(),37]);
  const cards = [];
  for (let stage=1; stage<=10; stage++) {
    cards.push(room.card_id);
    await db.query("update public.games set state='won' where id=$1",[room.id]);
    room = await rpc('advance_room',[owner,room.room_code,room.id]);
  }
  assert.equal(new Set(cards).size,10);
  assert.ok(cards.every(id => id >= 35 && id <= 54));
  assert.ok(cards.some(id => id === 35 || id === 45));
});
