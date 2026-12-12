import { getContext, publicGame, callRpc } from '../../../lib/server/supabase.js';
import { json, errorResponse, readBody, GameError } from '../../../lib/errors.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  try {
    const { owner, userDb } = await getContext(request);
    const { data, error } = await userDb.from('games').select('*').eq('owner_id', owner).gt('round_number', 0).order('round_number', { ascending: false }).limit(1).maybeSingle();
    if (error) throw new GameError('No pudimos recuperar tu partida. Volvé a intentar.', 503, 'database');
    return json({ game: publicGame(data) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request) {
  try {
    const { owner, admin } = await getContext(request);
    const body = await readBody(request);
    const game = await callRpc(admin, 'start_game', { p_owner: owner, p_restart: body.restart === true });
    return json({ game: publicGame(game) });
  } catch (error) { return errorResponse(error); }
}
