import { randomInt } from 'node:crypto';
import { ANIME_CARDS } from '../../../lib/anime';
import { CARDS } from '../../../lib/cards';
import { GameError, errorResponse, json, readBody } from '../../../lib/errors';
import { getContext, publicGame } from '../../../lib/server/supabase';

function roomCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!/^[0-9A-F]{8}$/.test(code)) throw new GameError('Ingresá el código de ocho caracteres de la sala.', 400, 'invalid_code');
  return code;
}

export async function GET(request) {
  try {
    const code = roomCode(new URL(request.url).searchParams.get('code'));
    const { owner, userDb } = await getContext(request);
    const { data, error } = await userDb.from('games').select('*').eq('owner_id', owner).eq('room_code', code).order('room_stage', { ascending: false }).limit(1).maybeSingle();
    if (error) throw new GameError('No pudimos recuperar la sala. Intentá de nuevo.', 503);
    if (!data) throw new GameError('Entrá a la sala con tu apodo y el código.', 404, 'not_member');
    return json({ game: publicGame(data) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request) {
  try {
    const { owner, admin } = await getContext(request);
    const body = await readBody(request);
    if (body.action === 'advance') {
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.gameId)) throw new GameError('Recargá la sala para continuar.', 400);
      const { data, error } = await admin.rpc('advance_room', { p_owner: owner, p_code: roomCode(body.code), p_previous: body.gameId });
      if (error) throw new GameError('No pudimos abrir la siguiente tarjeta. Volvé a intentar.', 503);
      if (data.error) throw new GameError('Entrá a la sala con tu apodo.', 404);
      return json({ game: publicGame(data) });
    }
    const name = typeof body.nickname === 'string' ? body.nickname.trim() : '';
    if (!name || [...name].length > 24) throw new GameError('Usá un apodo de hasta 24 caracteres.', 400);
    const create = body.action === 'create';
    if (!create && body.action !== 'join') throw new GameError('Elegí crear o entrar a una sala.', 400);
    if (create && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.creationId)) throw new GameError('Volvé a intentar crear la sala.', 400);
    const deck = body.edition === 'anime' ? ANIME_CARDS : CARDS;
    const { data, error } = await admin.rpc('enter_room', {
      p_owner: owner, p_name: name, p_code: create ? null : roomCode(body.code),
      p_creation: create ? body.creationId : null, p_card: create ? deck[randomInt(deck.length)].id : null,
    });
    if (error) throw new GameError('Las salas aún no están disponibles. Podés jugar solo o volver a intentar.', 503);
    if (data.error) throw new GameError('No encontramos esa sala. Revisá el código.', 404);
    return json({ code: data.room_code });
  } catch (error) { return errorResponse(error); }
}
