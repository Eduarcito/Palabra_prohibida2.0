import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { verifyIdentity } from '../identity.js';
import { GameError } from '../errors.js';
import { getRoundCard } from '../cards.js';

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !secret) throw new GameError('El juego aún no tiene configurada su conexión. Intentá de nuevo en un momento.', 503, 'configuration');
  return { url, anon, secret };
}
const authOptions = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

export async function getContext(request) {
  const { url, anon, secret } = config();
  const authClient = createClient(url, anon, { auth: authOptions });
  const { owner, token } = await verifyIdentity(request, authClient.auth);
  const userDb = createClient(url, anon, { auth: authOptions, global: { headers: { Authorization: `Bearer ${token}` } } });
  const admin = createClient(url, secret, { auth: authOptions });
  return { owner, userDb, admin };
}

export function publicGame(game) {
  if (!game) return null;
  return {
    ...(game.room_code && { roomStage: game.room_stage, participantId: game.first_game || game.id }),
    id: game.id, roundNumber: game.round_number, card: getRoundCard(game),
    state: game.state, attempts: game.attempts, remaining: 5 - game.attempts, turns: game.turns,
  };
}

export async function callRpc(admin, name, args) {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw new GameError('No pudimos guardar la partida. Conservamos tu pista para reintentar.', 503, 'database');
  return data;
}
