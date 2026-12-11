try { process.loadEnvFile('.env.local'); } catch { /* CI may inject variables directly. */ }
const required = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'OPENAI_API_KEY', 'OPENAI_MODEL'];
let missing = false;
for (const name of required) {
  const valid = Boolean(process.env[name]?.trim()) && !process.env[name].includes('TU-PROYECTO');
  console.log(`${name}: ${valid ? 'configurada' : 'FALTA'}`);
  if (!valid) missing = true;
}
process.exitCode = missing ? 1 : 0;
