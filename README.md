# La palabra prohibida

Conseguí que la IA adivine tu palabra en cinco pistas, sin usar las tres palabras prohibidas

Next.js (App Router), JavaScript, CSS, Supabase Auth + PostgreSQL y OpenAI Responses API. La primera ronda es **volcán**; el mazo incluye 35 tarjetas. No existe un modo de IA simulada en producción.

## Ejecutar localmente

1. Usá Node.js 22 o posterior y ejecutá `npm ci`.
2. Copiá `.env.example` a `.env.local` y completá las cinco variables. Nunca agregues este archivo a Git ni compartas las claves en el chat.
3. En Supabase → Authentication → Sign In / Providers, habilitá **Anonymous Sign-Ins**.
4. Ejecutá una sola vez `supabase/migrations/202612110001_individual_rounds.sql` en SQL Editor → New query → Run. También se puede aplicar con Supabase CLI (`supabase db push`) en un proyecto vinculado.
5. Ejecutá `npm run check:env` y `npm run dev`. Abrí http://localhost:3000.

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública publishable del mismo proyecto; también se acepta `NEXT_PUBLIC_SUPABASE_ANON_KEY` para la clave `anon` tradicional |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave de servidor `service_role` o secret del mismo proyecto; nunca pública |
| `OPENAI_API_KEY` | Clave de un proyecto OpenAI con acceso y crédito disponibles |
| `OPENAI_MODEL` | Modelo de Responses API, por ejemplo `gpt-4.1-mini` |

Supabase mantiene la sesión en este navegador. La ronda, las pistas y las respuestas viven en PostgreSQL; el almacenamiento de la pestaña solo conserva borradores e identificadores de reintento. Borrar los datos del navegador pierde el acceso a la identidad anónima.

## Pruebas

```sh
npm test
npm run test:browser
npm run build
npm start
```

`npm test` ejecuta la migración en PostgreSQL local mediante PGlite y prueba RLS, permisos, turnos simultáneos, idempotencia, validación, errores de IA y finalización. La IA y Auth están simuladas en estos tests.

`npm run test:browser` prueba escritorio y celular en Edge con servicios externos simulados, en un servidor aislado del puerto 3101. Verifica portada, ingreso, pistas rechazadas, recarga, reintentos, victoria y derrota en la quinta pista y repetición. Las capturas y trazas quedan en `test-results/`, excluido de Git. Para otro equipo, instalá Chromium con `npx playwright install chromium` y ejecutá con `PLAYWRIGHT_CHANNEL=chromium` (en PowerShell: `$env:PLAYWRIGHT_CHANNEL='chromium'`).

## Despliegue en Vercel

1. Conectá `Eduarcito/Palabra_prohibida2.0`, rama `main`, con preset **Next.js** y raíz del repositorio.
2. Cargá las cinco variables de `.env.example` en Project Settings → Environment Variables → Production. Las dos `NEXT_PUBLIC_*` se incorporan durante el build; redeployá si cambian.
3. Desplegá desde Git o con `vercel --prod` después de `vercel login`. La migración y Anonymous Sign-Ins deben estar listos en el mismo proyecto Supabase.
4. Antes del submit, abrí la URL pública desde una sesión sin acceso al hosting. Probá: portada → invitado → `VOLCAN` rechazado sin consumir → una pista válida y respuesta real → recarga con el mismo historial → terminar → Volvé a jugar.
5. Verificá el commit del despliegue. Los tests simulados y el build local no acreditan esta prueba pública. El submit del evento es manual y lo hace el propietario.

`/api/version` expone el SHA del build. Para un despliegue por CLI sin metadatos Git, pasá `--build-env BUILD_SHA=<SHA completo>` a `vercel --prod`.

Con el servidor local o público disponible, `node scripts/smoke-live.mjs https://TU-URL SHA_COMPLETO` verifica Auth, RLS, duplicados, persistencia y una ronda con **IA real**. Crea dos identidades anónimas de prueba y consume hasta cinco solicitudes de OpenAI; no usa la clave de servicio ni imprime credenciales. Esta prueba de API se complementa con abrir la URL pública y recargar en el navegador.

## Salas con amigos

Aplicá `supabase/migrations/202612120001_rooms.sql` después de la migración individual. La migración incorpora el marcador a la publicación `supabase_realtime`.

En **Jugá con amigos**, elegí un apodo y creá una sala. Compartí el código de ocho caracteres para que tus amigos entren desde la portada. Aplicá también `supabase/migrations/202612120002_ten_cards.sql`. Cada jugador recorre las mismas diez tarjetas a su ritmo. Después de la décima aparece el ranking de la sala. Se ordena por aciertos y luego por menos pistas totales. Los empates comparten puesto. Podés volver al modo individual desde la portada.

Con las variables reales configuradas, `node scripts/smoke-rooms.mjs URL` crea dos invitados, envía una pista a OpenAI y comprueba la recepción del marcador por WebSocket en el otro navegador.

## Garantías del servidor

El especial de anime se abre desde la portada o desde `/anime`. Aplicá `supabase/migrations/202612120003_anime.sql` después de las migraciones de salas. El código de la sala determina qué mazo reciben sus invitados.

- Verifica cada token con Supabase Auth (`getUser`). RLS permite leer solo las partidas propias; el navegador no puede escribir tablas ni ejecutar funciones de turnos.
- Valida de 1 a 160 caracteres y palabras completas sin distinguir mayúsculas ni tildes. Una pista inválida no reserva ni consume un turno.
- Reserva la ronda mediante bloqueo de fila, identificador de petición y contador esperado. Los duplicados devuelven el resultado guardado; dos pestañas no pueden consumir el mismo turno. Una reserva abandonada vence en 55 segundos.
- Los fallos de IA liberan la reserva sin aumentar el contador. Un reintento conserva su identificador incluso al recargar; una respuesta perdida se reconcilia con la base.
- OpenAI recibe únicamente instrucciones, pistas válidas y conjeturas previas. El servidor compara la respuesta con la tarjeta y registra el resultado atómicamente. Acertar en la quinta pista también gana.

Referencias: [Supabase Anonymous Sign-Ins](https://supabase.com/docs/guides/auth/auth-anonymous), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [OpenAI Responses](https://developers.openai.com/api/reference/resources/responses/methods/create).

Las tarjetas del especial muestran retratos y afiches. Las imágenes de *Kimetsu no Yaiba* provienen del [sitio oficial](https://demonslayer-anime.com/risshihen/character/) y las de *Jujutsu Kaisen* de las [fichas de MyAnimeList](https://myanimelist.net/anime/40748/Jujutsu_Kaisen/characters). Los archivos WebP se sirven desde el propio juego.
