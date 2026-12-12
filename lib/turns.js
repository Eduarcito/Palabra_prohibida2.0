import { getRoundCard } from './cards.js';
import { normalize, validateClue } from './rules.js';
import { GameError } from './errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const conflicts = {
  not_found: ['No encontramos esa partida en tu sesión.', 404],
  finished: ['Esta ronda ya terminó. Podés volver a jugar.', 409],
  stale: ['La ronda cambió en otra pestaña. Revisá el historial antes de enviar otra pista.', 409],
  busy: ['La IA ya está pensando una pista. Esperá unos segundos y volvé a intentar.', 409],
  invalid: ['La pista no es válida.', 400],
};
function checkResult(result) {
  if (result?.error) {
    const [message, status] = conflicts[result.error] || ['No pudimos completar el turno.', 503];
    throw new GameError(message, status, result.error);
  }
  return result;
}

export async function submitClue(owner, body, repository, guess) {
  const { gameId, requestId, expectedAttempts, clue: raw } = body;
  if (!UUID.test(gameId) || !UUID.test(requestId) || !Number.isInteger(expectedAttempts) || expectedAttempts < 0 || expectedAttempts > 4) {
    throw new GameError('El envío no es válido. Recargá la partida y probá de nuevo.', 400, 'invalid');
  }
  const game = await repository.get(owner, gameId);
  if (!game) throw new GameError('No encontramos esa partida en tu sesión.', 404, 'not_found');
  const card = getRoundCard(game);
  const validation = validateClue(raw, card);
  if (validation.error) throw new GameError(validation.error, 400, 'invalid_clue');
  const claim = checkResult(await repository.claim(owner, gameId, requestId, expectedAttempts, validation.clue));
  if (claim.replay) return claim.game;
  let answer;
  try {
    answer = await guess(claim.game.turns.map(({ clue, guess }) => ({ clue, guess })), validation.clue, Boolean(card.kind));
  } catch (error) {
    await repository.release(owner, gameId, claim.lease).catch(() => {});
    throw error;
  }
  const won = [card.word, ...(card.aliases || [])].some(name => normalize(name) === normalize(answer));
  const result = checkResult(await repository.finish(owner, gameId, requestId, claim.lease, answer, won));
  return result.game;
}
