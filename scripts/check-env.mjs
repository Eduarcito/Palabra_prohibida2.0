try { process.loadEnvFile('.env.local'); } catch { /* CI may inject variables directly. */ }
const required = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'OPENAI_API_KEY', 'OPENAI_MODEL'];
let missing = false;
for (const name of required) {
  const valid = Boolean(process.env[name]?.trim()) && !process.env[name].includes('TU-PROYECTO');
  console.log(`${name}: ${valid ? 'configurada' : 'FALTA'}`);
  if (!valid) missing = true;
}
const publicKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
console.log(`Clave pública Supabase (PUBLISHABLE_KEY o ANON_KEY): ${publicKey ? 'configurada' : 'FALTA'}`);
if (!publicKey) missing = true;
process.exitCode = missing ? 1 : 0;
