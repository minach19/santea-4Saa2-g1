// Lance Miku : dechiffre miku.bin en memoire avec le code MIKU_CODE du fichier .env.
import { createDecipheriv, scryptSync } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const ici = import.meta.dirname, env = join(ici, '.env');
if (existsSync(env)) process.loadEnvFile(env);
const code = (process.env.MIKU_CODE ?? '').trim();
if (!code) { console.error('Code manquant : ecrire MIKU_CODE dans le fichier .env (le demander a Wissem).'); process.exit(1); }
const b = readFileSync(join(ici, 'miku.bin'));
let source;
try {
  const d = createDecipheriv('aes-256-gcm', scryptSync(code, b.subarray(0, 16), 32, { N: 32768, maxmem: 1 << 26 }), b.subarray(16, 28));
  d.setAuthTag(b.subarray(28, 44));
  source = Buffer.concat([d.update(b.subarray(44)), d.final()]);
} catch { console.error('Code incorrect : verifier MIKU_CODE dans le fichier .env.'); process.exit(1); }
delete process.env.MIKU_CODE;
globalThis.__miku = join(ici, 'src');
await import(`data:text/javascript;base64,${source.toString('base64')}`);
