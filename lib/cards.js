import { ANIME_CARDS } from './anime.js';

export const CARDS = Object.freeze([
  { id: 0, word: 'volcán', forbidden: ['lava', 'montaña', 'fuego'], art: 'volcano' },
  { id: 1, word: 'pupusa', forbidden: ['maíz', 'queso', 'comida'], art: 'pupusa' },
  { id: 2, word: 'guitarra', forbidden: ['cuerdas', 'música', 'instrumento'], art: 'guitarra' },
  { id: 3, word: 'colibrí', forbidden: ['ave', 'alas', 'flor'], art: 'colibri' },
  { id: 4, word: 'hamaca', forbidden: ['dormir', 'colgar', 'descanso'], art: 'hamaca' },
  { id: 5, word: 'faro', forbidden: ['costa', 'torre', 'luz'], art: 'faro' },
  { id: 6, word: 'bicicleta', forbidden: ['ruedas', 'pedal', 'manubrio'], art: 'bicicleta' },
  { id: 7, word: 'reloj', forbidden: ['hora', 'tiempo', 'agujas'], art: 'reloj' },
  { id: 8, word: 'paraguas', forbidden: ['lluvia', 'mojar', 'sombrilla'], art: 'paraguas' },
  { id: 9, word: 'cometa', forbidden: ['viento', 'hilo', 'cielo'], art: 'cometa' },
  { id: 10, word: 'tambor', forbidden: ['golpe', 'ritmo', 'percusión'], art: 'tambor' },
  { id: 11, word: 'cámara', forbidden: ['foto', 'lente', 'imagen'], art: 'camara' },
  { id: 12, word: 'tortuga', forbidden: ['caparazón', 'lenta', 'reptil'], art: 'tortuga' },
  { id: 13, word: 'mariposa', forbidden: ['alas', 'oruga', 'insecto'], art: 'mariposa' },
  { id: 14, word: 'ballena', forbidden: ['mar', 'gigante', 'mamífero'], art: 'ballena' },
  { id: 15, word: 'cactus', forbidden: ['espinas', 'desierto', 'planta'], art: 'cactus' },
  { id: 16, word: 'girasol', forbidden: ['sol', 'pétalos', 'amarillo'], art: 'girasol' },
  { id: 17, word: 'piña', forbidden: ['fruta', 'tropical', 'corona'], art: 'pina' },
  { id: 18, word: 'sandía', forbidden: ['semillas', 'roja', 'fruta'], art: 'sandia' },
  { id: 19, word: 'café', forbidden: ['taza', 'grano', 'bebida'], art: 'cafe' },
  { id: 20, word: 'libro', forbidden: ['páginas', 'leer', 'autor'], art: 'libro' },
  { id: 21, word: 'llave', forbidden: ['puerta', 'cerradura', 'abrir'], art: 'llave' },
  { id: 22, word: 'brújula', forbidden: ['norte', 'dirección', 'aguja'], art: 'brujula' },
  { id: 23, word: 'ancla', forbidden: ['barco', 'puerto', 'hierro'], art: 'ancla' },
  { id: 24, word: 'velero', forbidden: ['vela', 'barco', 'viento'], art: 'velero' },
  { id: 25, word: 'avión', forbidden: ['piloto', 'vuelo', 'aeropuerto'], art: 'avion' },
  { id: 26, word: 'cohete', forbidden: ['espacio', 'astronauta', 'despegue'], art: 'cohete' },
  { id: 27, word: 'corona', forbidden: ['rey', 'reina', 'oro'], art: 'corona' },
  { id: 28, word: 'campana', forbidden: ['sonido', 'iglesia', 'metal'], art: 'campana' },
  { id: 29, word: 'tijeras', forbidden: ['cortar', 'papel', 'filo'], art: 'tijeras' },
  { id: 30, word: 'lupa', forbidden: ['aumento', 'lente', 'detective'], art: 'lupa' },
  { id: 31, word: 'caracol', forbidden: ['concha', 'lento', 'baba'], art: 'caracol' },
  { id: 32, word: 'pez', forbidden: ['agua', 'escamas', 'aletas'], art: 'pez' },
  { id: 33, word: 'helado', forbidden: ['frío', 'cono', 'crema'], art: 'helado' },
  { id: 34, word: 'puente', forbidden: ['río', 'cruzar', 'arco'], art: 'puente' },
]);

// Supabase stores the original five slots and the immutable round number.
// Keep cards from the original edition reproducible after a reload.
export function getRoundCard(game) {
  if (game.room_code || game.card_id >= 35) return getCard(game.card_id);
  const legacy = Date.parse(game.created_at) < Date.parse('2026-12-11T21:12:00Z');
  const group = legacy ? 0 : Math.floor(((game.round_number || 1) - 1) / 5);
  return getCard((group * 5 + game.card_id) % CARDS.length);
}

export function getCard(id) {
  const deck = id >= 35 ? ANIME_CARDS : CARDS;
  const card = deck.find(card => card.id === id);
  if (!card) throw new Error('Tarjeta desconocida.');
  return card;
}
