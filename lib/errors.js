export class GameError extends Error {
  constructor(message, status = 500, code = 'internal') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export function errorResponse(error) {
  if (error instanceof GameError) return json({ error: error.message, code: error.code }, error.status);
  // Never expose upstream responses, tokens, database rows or credentials.
  return json({ error: 'No pudimos conectar con el juego. Volvé a intentar.', code: 'internal' }, 500);
}

export async function readBody(request) {
  const text = await request.text();
  if (text.length > 2048) throw new GameError('La solicitud es demasiado larga.', 413, 'invalid');
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch { throw new GameError('La solicitud no es válida.', 400, 'invalid'); }
}
