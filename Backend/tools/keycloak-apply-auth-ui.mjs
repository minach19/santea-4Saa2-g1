import { readFileSync } from 'node:fs';

const cfg = Object.fromEntries(readFileSync(new URL('.env.local', import.meta.url), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const KC = cfg.KEYCLOAK_URL;
const FRONT = cfg.FRONTEND_URL ?? 'http://localhost:4200';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(KC)) throw new Error('Keycloak local uniquement');

const token = await (await fetch(`${KC}/realms/master/protocol/openid-connect/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: cfg.KEYCLOAK_ADMIN_USER, password: cfg.KEYCLOAK_ADMIN_PASSWORD }) })).json();
const H = { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' };
const admin = `${KC}/admin/realms/santea`;

const realm = await (await fetch(admin, { headers: H })).json();
const r1 = await fetch(admin, {
  method: 'PUT',
  headers: H,
  body: JSON.stringify({
    ...realm,
    loginTheme: 'santea',
    internationalizationEnabled: true,
    supportedLocales: ['fr'],
    defaultLocale: 'fr',
    registrationAllowed: true,
    registrationEmailAsUsername: true,
    editUsernameAllowed: false,
    loginWithEmailAllowed: true,
    duplicateEmailsAllowed: false,
    resetPasswordAllowed: true,
    passwordPolicy: 'length(8) and upperCase(1) and lowerCase(1) and digits(1)',
  }),
});
console.log('realm', r1.status);

const [front] = await (await fetch(`${admin}/clients?clientId=santea-frontend`, { headers: H })).json();
const r2 = await fetch(`${admin}/clients/${front.id}`, { method: 'PUT', headers: H, body: JSON.stringify({ ...front, baseUrl: `${FRONT}/` }) });
console.log('client baseUrl', r2.status);

const profile = await (await fetch(`${admin}/users/profile`, { headers: H })).json();
const keep = profile.attributes.filter((a) => !['telephone', 'dateNaissance'].includes(a.name));
const by = Object.fromEntries(keep.map((a) => [a.name, a]));
const attributes = [
  { ...by.lastName, displayName: '${lastName}', required: { roles: ['user', 'admin'] } },
  { ...by.firstName, displayName: '${firstName}', required: { roles: ['user', 'admin'] } },
  { ...by.email, displayName: '${email}', required: { roles: ['user', 'admin'] } },
  {
    name: 'telephone',
    displayName: '${telephone}',
    validations: { pattern: { pattern: '^\\+?[0-9 ]{8,15}$', 'error-message': 'telephoneInvalid' } },
    annotations: { inputType: 'html5-tel', inputTypePlaceholder: '+216 20 000 000' },
    permissions: { view: ['admin', 'user'], edit: ['admin', 'user'] },
    multivalued: false,
  },
  {
    name: 'dateNaissance',
    displayName: '${dateNaissance}',
    validations: { pattern: { pattern: '^\\d{4}-\\d{2}-\\d{2}$', 'error-message': 'dateNaissanceInvalid' } },
    annotations: { inputType: 'html5-date' },
    permissions: { view: ['admin', 'user'], edit: ['admin', 'user'] },
    multivalued: false,
  },
  by.username,
].filter(Boolean);
const r3 = await fetch(`${admin}/users/profile`, { method: 'PUT', headers: H, body: JSON.stringify({ ...profile, attributes }) });
console.log('profil utilisateur', r3.status, attributes.map((a) => a.name).join(' > '));
