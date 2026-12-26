// Comptes de demonstration SANTEA (DEV UNIQUEMENT) : Keycloak local + user-service local.
//
//   node tools/seed-demo-users.mjs                         cree les comptes manquants (idempotent) et ecrit demo-accounts.txt
//   node tools/seed-demo-users.mjs --reset-existing        AFFICHE les comptes existants qui seraient modifies (aucun changement)
//   node tools/seed-demo-users.mjs --reset-existing --only=a@x.tn,b@y.tn   reinitialise le mot de passe de ces comptes seulement
//   node tools/seed-demo-users.mjs --reset-existing --all   idem pour tous les comptes existants (apres confirmation de la liste)
//
// Coherence Keycloak / base utilisateurs : user-service n'offre aucun endpoint d'inscription et ne cree pas de compte Keycloak.
// Chaque compte est donc cree en deux temps : (1) compte de connexion via l'API d'administration de Keycloak (mot de passe hache
// par Keycloak, role du realm), (2) profil dans user-service via POST /api/users (jeton du compte de service, role ADMIN).
// Les identifiants (secret du client de service, administrateur Keycloak) viennent de tools/.env.local ; ils ne sont jamais affiches.
// Seul demo-accounts.txt contient des mots de passe. Les mots de passe des personnes inscrites elles-memes ne sont jamais exportes.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const OUT = join(root, 'demo-accounts.txt');
const FRONTEND = 'http://localhost:4200';

const cfg = Object.fromEntries(
  readFileSync(join(here, '.env.local'), 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
for (const key of ['KEYCLOAK_URL', 'USER_SERVICE_URL']) {
  const host = new URL(cfg[key]).hostname;
  if (!['localhost', '127.0.0.1'].includes(host)) fail(`Refus : ${key} doit pointer vers localhost.`);
}
const KC = cfg.KEYCLOAK_URL;
const REALM = cfg.KEYCLOAK_REALM;
const US = cfg.USER_SERVICE_URL;
const args = process.argv.slice(2);
const resetExisting = args.includes('--reset-existing');
const only = (args.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const all = args.includes('--all');

const DEMO = [
  { role: 'ADMIN', username: 'admin.demo', prenom: 'Salma', nom: 'Bouzid', email: 'admin.demo@demo.santea.tn', tel: '+216 20 100 001', naissance: '1985-02-14' },
  { role: 'MEDECIN', username: 'dr.khelifi', prenom: 'Nadia', nom: 'Khelifi', email: 'nadia.khelifi@demo.santea.tn', tel: '+216 20 100 002', naissance: '1979-06-03', specialite: 'Cardiologie' },
  { role: 'MEDECIN', username: 'dr.mejri', prenom: 'Walid', nom: 'Mejri', email: 'walid.mejri@demo.santea.tn', tel: '+216 20 100 003', naissance: '1983-11-21', specialite: 'Medecine generale' },
  { role: 'PATIENT', username: 'ines.hamdi', prenom: 'Ines', nom: 'Hamdi', email: 'ines.hamdi@demo.santea.tn', tel: '+216 20 100 004', naissance: '1992-04-17' },
  { role: 'PATIENT', username: 'omar.jlassi', prenom: 'Omar', nom: 'Jlassi', email: 'omar.jlassi@demo.santea.tn', tel: '+216 20 100 005', naissance: '1988-09-30' },
  { role: 'PATIENT', username: 'rym.sassi', prenom: 'Rym', nom: 'Sassi', email: 'rym.sassi@demo.santea.tn', tel: '+216 20 100 006', naissance: '1996-01-08' },
  { role: 'PATIENT', username: 'hedi.baccar', prenom: 'Hedi', nom: 'Baccar', email: 'hedi.baccar@demo.santea.tn', tel: '+216 20 100 007', naissance: '1975-12-12' },
  { role: 'PATIENT', username: 'mariem.cherif', prenom: 'Mariem', nom: 'Cherif', email: 'mariem.cherif@demo.santea.tn', tel: '+216 20 100 008', naissance: '2001-07-25' },
  { role: 'NUTRITIONNISTE', username: 'sarra.benamor', prenom: 'Sarra', nom: 'Ben Amor', email: 'sarra.benamor@demo.santea.tn', tel: '+216 20 100 009', naissance: '1987-03-09', specialite: 'Nutrition sportive' },
  { role: 'COACH', username: 'yassine.trabelsi', prenom: 'Yassine', nom: 'Trabelsi', email: 'yassine.trabelsi@demo.santea.tn', tel: '+216 20 100 010', naissance: '1990-08-19', specialite: 'Preparation physique' },
  { role: 'PHARMACIEN', username: 'lina.haddad', prenom: 'Lina', nom: 'Haddad', email: 'lina.haddad@demo.santea.tn', tel: '+216 20 100 011', naissance: '1984-10-02', specialite: 'Pharmacie clinique' },
];
const AREA = { ADMIN: '/admin', MEDECIN: '/medecin', PATIENT: '/patient', NUTRITIONNISTE: '/nutritionniste', COACH: '/coach', PHARMACIEN: '/pharmacien' };
const WORDS = ['Cedre', 'Lagune', 'Mimosa', 'Soleil', 'Olivier', 'Jasmin', 'Falaise', 'Citron', 'Horizon', 'Oasis', 'Figuier', 'Dune', 'Menthe', 'Azur', 'Safran'];

function fail(message) { console.error(message); process.exit(1); }
const motDePasse = () => `${WORDS[randomInt(WORDS.length)]}-${WORDS[randomInt(WORDS.length)]}-${WORDS[randomInt(WORDS.length)]}${randomInt(10, 100)}`;

async function call(url, init = {}) {
  let res;
  try { res = await fetch(url, init); } catch { fail(`Service injoignable : ${new URL(url).origin}. Demarrez Keycloak et user-service.`); }
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status, body };
}
const form = (obj) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(obj) });
const json = (method, token, obj) => ({ method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(obj) });
const auth = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

// ---- jeton du compte de service : administration Keycloak ET appels ADMIN a user-service ----
const svc = await call(`${KC}/realms/${REALM}/protocol/openid-connect/token`, form({ grant_type: 'client_credentials', client_id: cfg.KEYCLOAK_ADMIN_CLIENT_ID, client_secret: cfg.KEYCLOAK_ADMIN_CLIENT_SECRET }));
if (svc.status !== 200) fail('Impossible d\'obtenir le jeton du compte de service Keycloak (realm importe ? secret de tools/.env.local ?).');
const token = svc.body.access_token;
const kcUsers = `${KC}/admin/realms/${REALM}/users`;

async function kcFind(email) {
  const r = await call(`${kcUsers}?email=${encodeURIComponent(email)}&exact=true`, auth(token));
  return r.body?.[0] ?? null;
}
async function kcSetPassword(id, password) {
  const r = await call(`${kcUsers}/${id}/reset-password`, json('PUT', token, { type: 'password', value: password, temporary: false }));
  if (r.status !== 204) fail('Reinitialisation du mot de passe refusee par Keycloak.');
}
async function kcSetUsername(id, user, username) {
  if (user.username === username) return;
  const r = await call(`${kcUsers}/${id}`, json('PUT', token, { username, email: user.email, firstName: user.firstName, lastName: user.lastName, enabled: true, emailVerified: true }));
  if (r.status !== 204) fail(`Nom d'utilisateur ${username} refuse par Keycloak.`);
}
async function kcRole(id, role) {
  const current = (await call(`${kcUsers}/${id}/role-mappings/realm`, auth(token))).body ?? [];
  if (current.some((r) => r.name === role)) return;
  const rep = (await call(`${KC}/admin/realms/${REALM}/roles/${role}`, auth(token))).body;
  if (!rep?.id) fail(`Role ${role} introuvable dans Keycloak (le compte de service a-t-il le role view-realm ?).`);
  const r = await call(`${kcUsers}/${id}/role-mappings/realm`, json('POST', token, [rep]));
  if (r.status !== 204) fail(`Attribution du role ${role} refusee (HTTP ${r.status}).`);
}
/** Compte de connexion : cree s'il manque (avec ce mot de passe), role corrige dans tous les cas. */
async function kcEnsure(d, password) {
  let u = await kcFind(d.email);
  const isNew = !u;
  if (isNew) {
    const r = await call(kcUsers, json('POST', token, { username: d.email, email: d.email, firstName: d.prenom, lastName: d.nom, enabled: true, emailVerified: true, credentials: [{ type: 'password', value: password, temporary: false }] }));
    if (r.status !== 201) fail(`Creation du compte Keycloak ${d.email} refusee (HTTP ${r.status}).`);
    u = await kcFind(d.email);
  }
  await kcRole(u.id, d.role);
  return { user: u, isNew };
}
/** Profil dans user-service (POST /api/users, role ADMIN requis) : cree s'il manque. */
async function profileEnsure(d) {
  const existing = await call(`${US}/api/users/email/${encodeURIComponent(d.email)}`, auth(token));
  if (existing.status === 200) return false;
  if (existing.status !== 404) fail(`user-service refuse la lecture du profil ${d.email} (HTTP ${existing.status}). Le compte de service a-t-il le role ADMIN ?`);
  const r = await call(`${US}/api/users`, json('POST', token, { nom: d.nom, prenom: d.prenom, email: d.email, telephone: d.tel, dateNaissance: d.naissance, role: d.role, specialite: d.specialite ?? null }));
  if (r.status !== 201) fail(`Creation du profil ${d.email} refusee par user-service (HTTP ${r.status}).`);
  return true;
}

// ---- mots de passe deja generes (relecture du fichier pour rester idempotent) ----
const known = new Map();
if (existsSync(OUT)) {
  for (const line of readFileSync(OUT, 'utf8').split(/\r?\n/)) {
    const p = line.split(' | ').map((s) => s.trim());
    if (p.length === 5 && p[0] in AREA) known.set(p[2].toLowerCase(), p[3]);
  }
}

const accounts = [];
let created = 0;
let present = 0;
for (const d of DEMO) {
  let password = known.get(d.email);
  const { user, isNew } = await kcEnsure(d, password ?? (password = motDePasse()));
  if (!isNew && !known.has(d.email)) await kcSetPassword(user.id, password);   // compte de demonstration cree par ce script : mot de passe regenere
  await kcSetUsername(user.id, user, d.username);
  const profileCreated = await profileEnsure(d);
  if (isNew || profileCreated) created++; else present++;
  accounts.push({ role: d.role, username: d.username, email: d.email, password });
}

// ---- utilisateurs existants (hors demonstration) ----
const demoEmails = new Set(DEMO.map((d) => d.email));
const listed = await call(`${US}/api/users`, auth(token));
if (listed.status !== 200) fail(`Lecture de la liste des utilisateurs refusee (HTTP ${listed.status}).`);
const others = listed.body.filter((u) => !demoEmails.has(u.email.toLowerCase()));

const toReset = [];
if (resetExisting) {
  const selected = all ? others : others.filter((u) => only.includes(u.email.toLowerCase()));
  console.log('Comptes existants qui seraient modifies (mot de passe reinitialise, compte Keycloak cree si absent) :');
  for (const u of selected.length ? selected : others) console.log(`  - ${u.role} | ${u.email}`);
  if (!all && !only.length) {
    console.log('\nAucun changement effectue. Relancez avec --only=a@x.tn,b@y.tn ou --all pour confirmer la liste.');
  } else {
    for (const u of selected) {
      const password = motDePasse();
      const { user, isNew } = await kcEnsure({ email: u.email, prenom: u.prenom, nom: u.nom, role: u.role }, password);
      if (!isNew) await kcSetPassword(user.id, password);
      toReset.push({ role: u.role, username: user.username, email: u.email, password });
    }
  }
}

// ---- fichier ----
const resetEmails = new Set(toReset.map((u) => u.email.toLowerCase()));
const lines = [
  'DEV ONLY – local demo accounts. Do not commit or share.',
  `Generated: ${new Date().toISOString()}`,
  '',
  'ROLE | username | email | password | landing URL',
  ...[...accounts, ...toReset].map((a) => `${a.role} | ${a.username} | ${a.email} | ${a.password} | ${FRONTEND}${AREA[a.role] ?? '/connexion'}`),
  '',
  'Existing users (passwords are hashed and cannot be recovered)',
  'ROLE | username | email',
];
for (const u of others) {
  if (resetEmails.has(u.email.toLowerCase())) continue;
  const kc = await kcFind(u.email);
  lines.push(`${u.role} | ${kc?.username ?? '(pas de compte de connexion)'} | ${u.email}`);
}
writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log(`Termine : ${created} compte(s) cree(s) ou complete(s), ${present} deja present(s), ${toReset.length} reinitialise(s). Fichier : demo-accounts.txt`);
