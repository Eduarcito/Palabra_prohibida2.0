import { getContext, callRpc, publicGame } from '../../../lib/server/supabase.js';
import { submitClue } from '../../../lib/turns.js';
import { requestGuess } from '../../../lib/ai.js';
import { json, errorResponse, readBody, GameError } from '../../../lib/errors.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 45;

export async function POST(request) {
  try {
    const { owner, userDb, admin } = await getContext(request);
    const body = await readBody(request);
    const repository = {
      async get(owner, id) {
        const { data, error } = await userDb.from('games').select('*').eq('id', id).eq('owner_id', owner).maybeSingle();
        if (error) throw new GameError('No pudimos recuperar la ronda. Tu pista sigue disponible.', 503, 'database');
        return data;
      },
      claim: (owner, game, request, expected, clue) => callRpc(admin, 'claim_turn', { p_owner: owner, p_game: game, p_request: request, p_expected: expected, p_clue: clue }),
      finish: (owner, game, request, lease, guess, won) => callRpc(admin, 'finish_turn', { p_owner: owner, p_game: game, p_request: request, p_lease: lease, p_guess: guess, p_won: won }),
      release: (owner, game, lease) => callRpc(admin, 'release_turn', { p_owner: owner, p_game: game, p_lease: lease }),
    };
    const game = await submitClue(owner, body, repository, (history, clue, anime) => requestGuess(history, clue, { anime, key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL }));
    return json({ game: publicGame(game) });
  } catch (error) { return errorResponse(error); }
}
