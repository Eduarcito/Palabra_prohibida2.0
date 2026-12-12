import { getContext, publicGame, callRpc } from '../../../lib/server/supabase.js';
import { json, errorResponse, readBody, GameError } from '../../../lib/errors.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  try {
    const { owner, userDb } = await getContext(request);
    const anime = new URL(request.url).searchParams.get('mazo') === 'anime';
    const rounds = userDb.from('games').select('*').eq('owner_id', owner).gt('round_number', 0);
    const edition = anime ? rounds.gte('card_id', 35) : rounds.lt('card_id', 35);
    const { data, error } = await edition.order('round_number', { ascending: false }).limit(1).maybeSingle();
    if (error) throw new GameError('No pudimos recuperar tu partida. Volvé a intentar.', 503, 'database');
    return json({ game: publicGame(data) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request) {
  try {
    const { owner, admin } = await getContext(request);
    const body = await readBody(request);
    const args = { p_owner: owner, p_restart: body.restart === true };
    const anime = new URL(request.url).searchParams.get('mazo') === 'anime';
    const game = anime ? await callRpc(admin, 'start_edition', { ...args, p_anime: true }) : await callRpc(admin, 'start_game', args);
    return json({ game: publicGame(game) });
  } catch (error) { return errorResponse(error); }
}
