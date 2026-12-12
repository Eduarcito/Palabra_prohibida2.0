import { test, expect } from '@playwright/test';
import { CARDS } from '../../lib/cards.js';
import { validateClue } from '../../lib/rules.js';

async function simulatedServices(page, { win = true } = {}) {
  let game = { id: '11111111-1111-4111-8111-111111111111', roundNumber: 1, card: CARDS[0], state: 'active', attempts: 0, remaining: 5, turns: [] };
  const requests = [];
  let signIns = 0;
  let failNext = false;
  let loseResponse = false;
  const user = { id: '22222222-2222-4222-8222-222222222222', aud: 'authenticated', role: 'authenticated', is_anonymous: true, created_at: new Date().toISOString() };
  const token = `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`;
  await page.route('https://demo.supabase.co/auth/v1/**', route => {
    signIns++;
    return route.fulfill({ json: { access_token: token, refresh_token: 'test-refresh', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user } });
  });
  await page.route('**/api/game', async route => {
    const body = route.request().postDataJSON();
    if (body?.restart && game.state !== 'active') game = { ...game, id: crypto.randomUUID(), roundNumber: game.roundNumber + 1, card: CARDS[1], state: 'active', attempts: 0, remaining: 5, turns: [] };
    await route.fulfill({ json: { game } });
  });
  await page.route('**/api/clue', async route => {
    const body = route.request().postDataJSON(); requests.push(body);
    const validation = validateClue(body.clue, game.card);
    if (validation.error) return route.fulfill({ status: 400, json: { error: validation.error, code: 'invalid_clue' } });
    if (failNext) { failNext = false; return route.fulfill({ status: 502, json: { error: 'La IA no pudo responder. No perdiste ninguna pista.', code: 'ai_failed' } }); }
    if (!game.turns.some(t => t.requestId === body.requestId)) {
      game.attempts++;
      game.remaining--;
      game.turns.push({ requestId: body.requestId, number: game.attempts, clue: body.clue, guess: win && game.attempts === 5 ? 'volcán' : ['faro', 'océano', 'tierra', 'nube', 'isla'][game.attempts - 1] });
      if (game.attempts === 5) game.state = win ? 'won' : 'lost';
    }
    if (loseResponse) { loseResponse = false; return route.abort(); }
    return route.fulfill({ json: { game } });
  });
  return { requests, get signIns() { return signIns; }, fail: () => { failNext = true; }, lose: () => { loseResponse = true; } };
}

test('portada: metadatos, frase exacta y diseño sin desbordamiento', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page).toHaveTitle('La palabra prohibida');
  await expect(page.getByText('Conseguí que la IA adivine tu palabra en cinco pistas, sin usar las tres palabras prohibidas', { exact: true })).toBeVisible();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Conseguí que la IA/);
  await expect(page.getByRole('link', { name: 'Jugá como invitado' })).toHaveAttribute('href', '/jugar');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('portada.png'), fullPage: true });
});

for (const mode of ['Jugá como invitado', 'Jugá con amigos']) {
  test(`la música arranca con ${mode} y respeta la pausa`, async ({ page }) => {
    await simulatedServices(page);
    await page.goto('/');
    const control = page.getByRole('button', { name: 'Música de fondo' });
    await expect(control).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('link', { name: mode }).click();
    await expect(control).toHaveAttribute('aria-pressed', 'true');
    const audio = page.locator('audio');
    await expect.poll(() => audio.evaluate(a => a.currentTime)).toBeGreaterThan(0.3);
    expect(await audio.evaluate(a => a.loop)).toBe(true);
    await control.click();
    await page.getByRole('link', { name: 'La palabra prohibida, inicio' }).click();
    await page.getByRole('link', { name: mode }).click();
    await expect(control).toHaveAttribute('aria-pressed', 'false');
    expect(await audio.evaluate(a => a.paused)).toBe(true);
  });
}

test('crea una sala, abre su tarjeta privada y muestra puestos compartidos', async ({ page }) => {
  await simulatedServices(page);
  const code = 'A0B1C2D3';
  const game = { id: 'room-game', participantId: 'room-game', roomStage: 1, roundNumber: null, card: CARDS[17], state: 'active', attempts: 0, remaining: 5, turns: [] };
  await page.route('**/api/rooms', async route => {
    const body = route.request().postDataJSON();
    expect(body.action).toBe('create');
    expect(body.nickname).toBe('Luz');
    await route.fulfill({ json: { code } });
  });
  await page.route('**/api/rooms?code=*', route => route.fulfill({ json: { game } }));
  await page.route('**/rest/v1/room_scores?*', route => route.fulfill({ json: [
    { game_id: 'b', nickname: 'Beto', attempts: 12, completed: 10, wins: 9 },
    { game_id: 'a', nickname: 'Ana', attempts: 12, completed: 10, wins: 9 },
    { game_id: game.id, nickname: 'Luz', attempts: 0, completed: 0, wins: 0 },
  ] }));
  await page.goto('/');
  await page.getByRole('link', { name: 'Jugá con amigos' }).click();
  await page.getByLabel('Tu apodo').fill('Luz');
  await page.getByRole('button', { name: 'Creá tu sala' }).click();
  await expect(page.locator('.secret-card h2')).toHaveText(game.card.word);
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await expect(page.getByText('1. Ana')).toBeVisible();
  await expect(page.getByText('1. Beto')).toBeVisible();
  await expect(page.getByText('Luz (vos)')).toBeVisible();
  await expect(page.getByLabel('Escribí tu pista')).toBeVisible();
});

test('sigue en la sala hasta la décima tarjeta y conserva el ranking al recargar', async ({ page }) => {
  await simulatedServices(page);
  const code = 'ABCD1234';
  let stage = 1;
  let finished = false;
  const game = () => ({
    id: `card-${stage}`, participantId: 'member', roomStage: stage, card: CARDS[stage - 1],
    state: finished ? 'won' : 'active', attempts: Number(finished), remaining: finished ? 4 : 5,
    turns: finished ? [{ requestId: 'saved', number: 1, clue: 'Un recuerdo', guess: CARDS[stage - 1].word }] : [],
  });
  await page.route('**/api/rooms?code=*', route => route.fulfill({ json: { game: game() } }));
  await page.route('**/api/rooms', route => {
    expect(route.request().postDataJSON().gameId).toBe(game().id);
    expect(finished).toBe(true);
    stage++; finished = false;
    return route.fulfill({ json: { game: game() } });
  });
  await page.route('**/api/clue', route => {
    finished = true;
    return route.fulfill({ json: { game: game() } });
  });
  await page.route('**/rest/v1/room_scores?*', route => route.fulfill({ json: [
    { game_id: 'member', nickname: 'Luz', completed: stage - Number(!finished), wins: stage - Number(!finished), attempts: stage },
    { game_id: 'guest', nickname: 'Ana', completed: 3, wins: 2, attempts: 8 },
  ] }));
  await page.goto(`/salas/${code}`);
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`TARJETA ${i} DE 10 · SALA CON AMIGOS`)).toBeVisible();
    const input = page.getByLabel('Escribí tu pista');
    await input.fill('Un recuerdo');
    await input.press('Enter');
    if (i < 10) await page.getByRole('button', { name: /Siguiente tarjeta/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Terminaste la partida.' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('1. Luz (vos)')).toBeVisible();
  await expect(page.getByText('Ana', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver a salas' })).toBeVisible();
});

test('invitado, pista rechazada, recarga, quinta pista ganadora y volver a jugar', async ({ page }, testInfo) => {
  const services = await simulatedServices(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Jugá como invitado' }).click();
  await expect(page.getByRole('heading', { name: 'volcán', exact: true })).toBeVisible();
  const field = page.getByLabel('Escribí tu pista');
  await expect(field).toHaveAttribute('enterkeyhint', 'send');
  await field.fill('VOLCAN');
  await field.press('Enter');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('No podés usar');
  await expect(page.getByText('0 de 5 pistas usadas', { exact: true })).toBeVisible();
  await expect(field).toHaveValue('VOLCAN');
  await page.reload();
  await expect(field).toHaveValue('VOLCAN');
  await page.evaluate(() => document.fonts.ready);
  const formTop = () => page.locator('.clue-form').evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  const restingTop = await formTop();
  for (let i = 1; i <= 5; i++) {
    await field.fill(i === 1 ? 'El de Izalco fue conocido como el Faro del Pacífico' : `Una pista creativa número ${i}`);
    await field.press('Enter');
    await expect.poll(() => services.requests.length).toBe(i + 1);
    await expect(page.getByText(`${i} de 5 pistas usadas`, { exact: true })).toBeVisible();
    if (i < 5) {
      await expect(page.locator('.robot-speech')).toHaveText(['¿faro?', '¿océano?', '¿tierra?', '¿nube?'][i - 1]);
      expect(Math.abs(await formTop() - restingTop)).toBeLessThanOrEqual(1);
    }
    if (i === 1) {
      await page.reload();
      await expect(page.getByText('1 de 5 pistas usadas', { exact: true })).toBeVisible();
      await expect(page.locator('.robot-speech')).toHaveText('¿faro?');
      await page.getByRole('button', { name: 'Ver mis pistas (1)' }).click();
      await expect(page.getByText('El de Izalco fue conocido como el Faro del Pacífico', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Cerrar' }).click();
    }
  }
  await expect(page.getByText('¡LO CONSEGUISTE!', { exact: true })).toBeVisible();
  await expect(page.locator('.confetti i')).toHaveCount(42);
  await page.reload();
  await expect(page.getByText('¡LO CONSEGUISTE!', { exact: true })).toBeVisible();
  await expect(page.locator('.confetti')).toHaveCount(0);
  await expect(field).toHaveCount(0);
  expect(services.signIns).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('victoria.png'), fullPage: true });
  await page.getByRole('button', { name: 'Volvé a jugar' }).click();
  await expect(page.getByRole('heading', { name: 'pupusa', exact: true })).toBeVisible();
  await expect(page.getByText('0 de 5 pistas usadas', { exact: true })).toBeVisible();
});

test('fallo de IA conserva pista e identificador al recargar; respuesta perdida se reconcilia', async ({ page }, testInfo) => {
  const services = await simulatedServices(page);
  await page.goto('/jugar');
  const field = page.getByLabel('Escribí tu pista');
  await field.fill('Una pista que quiero conservar');
  services.fail();
  await page.getByRole('button', { name: 'Enviar pista' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('No perdiste ninguna pista');
  await expect(field).toHaveValue('Una pista que quiero conservar');
  await page.reload();
  await expect(field).toHaveValue('Una pista que quiero conservar');
  await page.getByRole('button', { name: 'Enviar pista' }).click();
  await expect(page.getByText('1 de 5 pistas usadas', { exact: true })).toBeVisible();
  expect(services.requests[0].requestId).toBe(services.requests[1].requestId);
  await field.fill('Una segunda conexión inesperada');
  services.lose();
  await page.getByRole('button', { name: 'Enviar pista' }).click();
  await expect(page.getByText('2 de 5 pistas usadas', { exact: true })).toBeVisible();
  await expect(field).toHaveValue('');
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  const chatBounds = await page.locator('.robot-panel').boundingBox();
  const formBounds = await page.locator('.clue-form').boundingBox();
  expect(formBounds.y).toBeGreaterThanOrEqual(chatBounds.y + chatBounds.height - 1);
  await page.screenshot({ path: testInfo.outputPath('conversacion.png'), fullPage: true });
});

test('sonido de respuesta y victoria, con silencio persistente', async ({ page }) => {
  await simulatedServices(page);
  await page.addInitScript(() => {
    window.notes = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.notes.push(this.frequency.value);
      return start.apply(this, args);
    };
  });
  await page.goto('/jugar');
  const field = page.getByLabel('Escribí tu pista');
  const mute = page.getByRole('button', { name: 'Sonido', exact: true });
  await field.fill('lava');
  await field.press('Enter');
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  expect(await page.evaluate(() => window.notes)).toHaveLength(0);
  await field.fill('Una primera conexión');
  await field.press('Enter');
  await expect.poll(() => page.evaluate(() => window.notes.length)).toBe(2);
  await mute.click();
  await page.reload();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  for (let i = 2; i <= 5; i++) {
    if (i === 5) await mute.click();
    await field.fill(`Otra idea número ${i}`);
    await field.press('Enter');
    await expect(page.getByText(`${i} de 5 pistas usadas`, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.notes.length)).toBe(i === 5 ? 3 : 0);
  }
});

test('cinco errores de conjetura terminan la ronda con opción de repetir', async ({ page }) => {
  await simulatedServices(page, { win: false });
  await page.goto('/jugar');
  for (let i = 1; i <= 5; i++) {
    await page.getByLabel('Escribí tu pista').fill(`Una pista número ${i}`);
    await page.getByRole('button', { name: 'Enviar pista' }).click();
    await expect(page.getByText(`${i} de 5 pistas usadas`, { exact: true })).toBeVisible();
  }
  await expect(page.getByText('SE TERMINARON LAS PISTAS', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Volvé a jugar' })).toBeVisible();
  await expect(page.locator('.confetti')).toHaveCount(0);
  await expect(page.getByLabel('Escribí tu pista')).toHaveCount(0);
});
