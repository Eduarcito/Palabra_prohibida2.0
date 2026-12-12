export const MAX_CLUES = 5;
export const MAX_LENGTH = 160;

export function normalize(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

export function validateClue(value, card) {
  if (typeof value !== 'string') return { error: 'Escribí una pista de 1 a 160 caracteres.' };
  const clue = value.trim();
  if (!clue || [...value].length > MAX_LENGTH) {
    return { error: 'Tu pista debe tener entre 1 y 160 caracteres.' };
  }
  const words = normalize(clue).match(/\p{L}+/gu) || [];
  if (!words.length) return { error: 'Incluí al menos una palabra en tu pista.' };
  const terms = [card.word, ...card.forbidden, ...(card.aliases || [])];
  if (card.kind === 'personaje') terms.push(...card.word.split(' '));
  const phrase = ' ' + words.join(' ') + ' ';
  const blocked = terms.find(term => phrase.includes(' ' + normalize(term) + ' '));
  if (blocked) return { error: `No podés usar «${blocked}». Probá decirlo de otra forma.` };
  return { clue };
}

export function parseGuess(value, anime = false) {
  if (typeof value !== 'string') throw new Error('La IA no devolvió una palabra.');
  const guess = value.trim().replace(/^[«»"'¿¡\s]+|[«»"'?!.,;:\s]+$/gu, '');
  if (anime) {
    const name = guess.replace(/\s*[:–—]\s*/gu, ' ').replace(/\s+/gu, ' ');
    if (name.length <= 48 && /^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+){0,6}$/u.test(name)) return name;
  }
  if (!/^[\p{L}\p{M}]{1,48}$/u.test(guess)) throw new Error('La IA no devolvió una sola palabra.');
  return guess.toLocaleLowerCase('es');
}

export function roundState(attempts, guess, word) {
  if (normalize(guess) === normalize(word)) return 'won';
  return attempts >= MAX_CLUES ? 'lost' : 'active';
}
