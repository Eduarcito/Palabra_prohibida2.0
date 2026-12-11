'use client';
import { createClient } from '@supabase/supabase-js';

let client;
export function browserSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('El juego aún no está conectado. Volvé a intentar en un momento.');
  client ??= createClient(url, key);
  return client;
}

let signingIn;
export async function ensureGuest() {
  if (signingIn) return signingIn;
  const signIn = async () => {
    const supabase = browserSupabase();
    const { data: { session } } = await supabase.auth.getSession();
    if (session) return session;
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.session) throw new Error('No pudimos iniciar la sesión de invitado. Intentá de nuevo en un momento.');
    return data.session;
  };
  signingIn = (navigator.locks ? navigator.locks.request('palabra-invitado', signIn) : signIn());
  try { return await signingIn; } finally { signingIn = null; }
}

export async function api(path, options = {}) {
  const { data: { session } } = await browserSupabase().auth.getSession();
  if (!session) throw new Error('Tu sesión venció. Recargá la página para volver a entrar.');
  const response = await fetch(path, {
    ...options, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
  });
  let data;
  try { data = await response.json(); } catch { throw new Error('Se interrumpió la conexión. Tu pista sigue acá; podés reintentar.'); }
  if (!response.ok) {
    const error = new Error(data.error || 'No pudimos completar la solicitud. Intentá de nuevo.');
    error.code = data.code;
    throw error;
  }
  return data;
}
