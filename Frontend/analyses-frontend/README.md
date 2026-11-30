# SANTÉA : frontend

Application Angular 21 unique (composants autonomes, signals, routes en lazy loading) pour la plateforme SANTÉA :
analyses médicales, rendez-vous, santé quotidienne et utilisateurs. Aucune autre dépendance que `@fontsource-variable/inter`.

## Lancer

Ordre de démarrage : `eureka-server` (8761), `user-service` (8086), `analyse-service` (8087), `appointment-service` (8088),
`sante-quotidienne-service` (8089, PostgreSQL requis), puis :

```powershell
npm install
npm start
```

Le serveur de développement (http://localhost:4200) redirige les appels `/api`, `/eureka` et `/svc` vers les services
grâce à `proxy.conf.json` : le code n'utilise que des URL relatives. `npm run build` produit la version de production.

## Zones et accès (mode démo)

La connexion est **temporaire** : on saisit un numéro d'utilisateur, l'application vérifie le nom et le rôle
(`GET /api/users/{id}`) puis ouvre la zone. Aucun jeton, aucun mot de passe. Voir le TODO en tête de
`src/app/core/session/auth-session.ts` : à remplacer par Keycloak/JWT.

| Zone | Rôle requis | Comptes de démonstration (seed de user-service) |
|---|---|---|
| `/patient` | `PATIENT` | n° 1 (Sami Ben Ali), n° 7 (Yassine Saidi) |
| `/medecin` | `MEDECIN` | n° 2 (Amira Trabelsi) |
| `/admin` | `ADMIN` | n° 6 (Emna Belhassen) |

Les gardes de rôle ne sont qu'un confort d'affichage : le backend n'applique aucun contrôle d'accès.

## Modules

| Module | Patient | Médecin | Administration |
|---|---|---|---|
| Analyses | synthèse, résultats, évolution, catalogue | | tableau de bord, analyses, résultats, dossier |
| Rendez-vous | réserver, reporter, annuler, détail imprimable | agenda, confirmer, consultations | tous les rendez-vous, filtres, suppression |
| Santé quotidienne | journée, historique, tendances | suivi d'un patient (lecture) | suivi d'un patient, catalogue de symptômes |
| Utilisateurs | profil | dossier patient 360° | liste, fiche, création, modification, statut |
| Transverse | accueil, palette Ctrl+K | accueil, palette Ctrl+K | accueil, palette Ctrl+K, supervision (Eureka) |

## Organisation

- `src/app/core` : API typée par service (`api/`), intercepteur d'erreurs, session, navigation, services d'interface.
- `src/app/shared` : composants communs (graphiques SVG, calendrier, onglets, chronologie, palette, états vides/erreur…).
- `src/app/layout` : coques des zones (patient, personnel) et sélecteur de module.
- `src/app/features/<module>` : une fonctionnalité par dossier (`rendezvous`, `sante`, `utilisateurs`, `dossier`, `dashboard`, `patient`).
- `src/styles.css` : design system (jetons, thèmes clair et sombre, composants globaux).

Les données de santé sont présentées sans interprétation (pas de seuils ni de jugement) ; le message
« Ces résultats ne remplacent pas l'avis de votre médecin » accompagne les pages concernées.
