import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let commit = process.env.BUILD_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
if (!commit) {
  try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { commit = 'unknown'; }
}

export default {
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  // Only this public identifier is embedded; secrets are never added to `env`.
  env: { APP_BUILD_SHA: /^[a-f0-9]{40}$/i.test(commit || '') ? commit : 'unknown' },
};
