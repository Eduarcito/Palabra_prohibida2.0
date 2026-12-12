import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const origin = process.argv[2];
if (!origin) throw new Error('Indicá la URL del juego.');
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' });
try {
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const guest = await browser.newPage();
  await host.goto(origin);
  await host.getByRole('link', { name: 'Jugá con amigos' }).click();
  await host.getByLabel('Tu apodo').fill('Alba');
  await host.getByRole('button', { name: 'Creá tu sala' }).click();
  await expect(host).toHaveURL(/\/salas\/[A-F0-9]{8}$/, { timeout: 20000 });
  const code = new URL(host.url()).pathname.split('/').pop();
  await guest.goto(new URL('/salas', origin).href);
  await guest.getByRole('button', { name: 'Entrar con código' }).click();
  await guest.getByLabel('Tu apodo').fill('Beto');
  await guest.getByLabel('Código de sala').fill(code);
  await guest.getByRole('button', { name: 'Entrá a la sala' }).click();
  await expect(host.getByText('Beto', { exact: true })).toBeVisible({ timeout: 20000 });
  const target = await host.locator('.secret-card h2').textContent();
  await expect(guest.locator('.secret-card h2')).toHaveText(target);
  let realtimeUpdate = false;
  // Attach before reload to observe the guest's new authenticated socket.
  guest.on('websocket', socket => socket.on('framereceived', ({ payload }) => {
    if (typeof payload === 'string' && payload.includes('postgres_changes') && payload.includes('UPDATE') && payload.includes('Alba')) realtimeUpdate = true;
  }));
  await guest.reload();
  await expect(guest.getByText('Beto (vos)')).toBeVisible();
  const clue = 'Siempre me recuerda a las excursiones de mi infancia';
  await host.getByLabel('Escribí tu pista').fill(clue);
  await host.getByRole('button', { name: 'Enviar pista' }).click();
  await expect(guest.locator('.room-board li').filter({ hasText: 'Alba' })).toContainText('1 pista', { timeout: 45000 });
  await expect.poll(() => realtimeUpdate, { timeout: 12000 }).toBe(true);
  await expect(guest.locator('.robot-panel')).not.toContainText(clue);
  await expect(guest.getByText('0 de 5 pistas usadas')).toBeVisible();
  await host.reload();
  await host.getByRole('button', { name: 'Ver mis pistas (1)' }).click();
  await expect(host.getByRole('dialog')).toContainText(clue);
  await host.goto(new URL('/jugar', origin).href);
  await expect(host.getByText('0 de 5 pistas usadas')).toBeVisible();
  assert.equal(await host.locator('.room-board').count(), 0);
  console.log('OK: dos sesiones, tarjeta compartida, pista real privada, actualización Realtime, recarga y ronda individual independiente.');
} finally {
  await browser.close();
}
