import { GameError } from './errors.js';

export async function verifyIdentity(request, auth) {
  const header = request.headers.get('authorization');
  const token = header?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) throw new GameError('Entrá como invitado para jugar.', 401, 'unauthorized');
  // getUser validates the token with Supabase Auth; never trust client user IDs.
  const { data, error } = await auth.getUser(token);
  if (error || !data?.user?.id) throw new GameError('Tu sesión venció. Volvé a entrar como invitado.', 401, 'unauthorized');
  return { owner: data.user.id, token };
}
