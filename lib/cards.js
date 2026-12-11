export const CARDS = Object.freeze([
  { id: 0, word: 'volcán', forbidden: ['lava', 'montaña', 'fuego'], art: 'volcano' },
  { id: 1, word: 'pupusa', forbidden: ['maíz', 'queso', 'comida'], art: 'pupusa' },
  { id: 2, word: 'guitarra', forbidden: ['cuerdas', 'música', 'instrumento'], art: 'guitarra' },
  { id: 3, word: 'colibrí', forbidden: ['ave', 'alas', 'flor'], art: 'colibri' },
  { id: 4, word: 'hamaca', forbidden: ['dormir', 'colgar', 'descanso'], art: 'hamaca' },
]);

export function getCard(id) {
  const card = CARDS.find(card => card.id === id);
  if (!card) throw new Error('Tarjeta desconocida.');
  return card;
}
