// Applique (idempotent) au Keycloak LOCAL deja demarre les reglages du realm « santea » necessaires a la connexion Angular :
//   1. client santea-frontend : code d'autorisation + PKCE (S256), redirection et origine http://localhost:4200, mots de passe directs coupes
//   2. realm : inscription Keycloak activee, connexion par e-mail activee
//   3. role par defaut des nouveaux comptes = PATIENT (l'inscription ne propose aucun role)
//   4. compte de service santea-user-service : role ADMIN (outil de seed : appels ADMIN a user-service sans mot de passe)
//   5. theme de connexion « santea » (tools/keycloak-theme) si le dossier du theme est installe
// Identifiants lus dans tools/.env.local, jamais affiches. Refuse de s'executer hors localhost.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cfg = Object.fromEntries(
  readFileSync(join(here, '.env.local'), 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
if (!['localhost', '127.0.0.1'].includes(new URL(cfg.KEYCLOAK_URL).hostname)) { console.error('Refus : Keycloak doit etre local.'); process.exit(1); }
const KC = cfg.KEYCLOAK_URL;
const R = `${KC}/admin/realms/${cfg.KEYCLOAK_REALM}`;
const FRONT = 'http://localhost:4200';

const t = await fetch(`${KC}/realms/master/protocol/openid-connect/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: cfg.KEYCLOAK_ADMIN_USER, password: cfg.KEYCLOAK_ADMIN_PASSWORD }) });
if (!t.ok) { console.error('Connexion administrateur Keycloak impossible.'); process.exit(1); }
const H = { Authorization: `Bearer ${(await t.json()).access_token}`, 'Content-Type': 'application/json' };
const get = async (p) => (await fetch(R + p, { headers: H })).json();
const put = async (p, body, method = 'PUT') => { const r = await fetch(R + p, { method, headers: H, body: body === undefined ? undefined : JSON.stringify(body) }); if (!r.ok && r.status !== 409) { console.error(`${method} ${p} -> HTTP ${r.status}`); process.exit(1); } return r.status; };

// 1. client public santea-frontend
const [front] = await get('/clients?clientId=santea-frontend');
await put(`/clients/${front.id}`, {
  ...front, standardFlowEnabled: true, implicitFlowEnabled: false, directAccessGrantsEnabled: false,
  redirectUris: [`${FRONT}/*`], webOrigins: [FRONT],
  attributes: { ...front.attributes, 'pkce.code.challenge.method': 'S256', 'post.logout.redirect.uris': `${FRONT}/*` },
});
// 2. realm
const realm = await get('');
await put('', { ...realm, registrationAllowed: true, loginWithEmailAllowed: true, registrationEmailAsUsername: false, resetPasswordAllowed: false, verifyEmail: false });
// 3. role par defaut = PATIENT
const patient = await get('/roles/PATIENT');
const defaultRole = await get(`/roles/default-roles-${cfg.KEYCLOAK_REALM}`);
const composites = await get(`/roles-by-id/${defaultRole.id}/composites`);
if (!composites.some((r) => r.name === 'PATIENT')) await put(`/roles-by-id/${defaultRole.id}/composites`, [patient], 'POST');
// 4. role ADMIN du compte de service
const svc = (await get(`/users?username=service-account-${cfg.KEYCLOAK_ADMIN_CLIENT_ID}&exact=true`))[0];
const have = await get(`/users/${svc.id}/role-mappings/realm`);
if (!have.some((r) => r.name === 'ADMIN')) await put(`/users/${svc.id}/role-mappings/realm`, [await get('/roles/ADMIN')], 'POST');
// 5. theme de connexion
await put('', { ...(await get('')), loginTheme: 'santea' });
console.log('Realm « santea » mis a jour.');
