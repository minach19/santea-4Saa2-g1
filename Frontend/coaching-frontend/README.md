# Coaching Frontend — SANTÉA

Interface Angular du microservice Coaching Sportif : programmes sportifs et séances.

Elle est adaptée du frontend Santé quotidienne de l'équipe ; voir [ORIGINE.md](ORIGINE.md).

## Technologies et prérequis

| Élément | Version |
|---|---|
| Angular | 21.2 |
| TypeScript | 5.9 |
| Node.js | 20.19+, 22.12+ ou 24+ |
| npm | 11 (testé avec 11.6.2) |

Aucune bibliothèque graphique : le style est dans `src/coaching.css` et dans les composants.

## Dépendances pour fonctionner

| Composant | Port | Rôle | Dossier |
|---|---|---|---|
| API Gateway | 8080 | Seul point d'entrée du frontend | `Backend/api-gateway-eureka` |
| Coaching Service | 8083 | Programmes et séances (MySQL `coaching_db`) | `Backend/coaching-service` |
| Eureka Server | 8761 | Annuaire utilisé par la Gateway et Coaching | `Backend/eureka-server` |
| User Service (nom Eureka `user`) | trouvé via Eureka | Vérifie le patient et le coach | branche `user_rendezvous` |

Sans User Service, la consultation et les séances fonctionnent, mais la création d'un programme
(ou le changement de patient ou de coach) répond « User Service indisponible ».

## Installation et démarrage

```powershell
npm ci
npm start
```

Ouvrir http://localhost:4200. Démarrer avant : MySQL, Eureka, User Service, Coaching, puis la Gateway.

`npm ci --ignore-scripts` suffit aussi (testé sous Windows).

Compilation :

```powershell
npm run build
```

## Proxy vers l'API Gateway

Le frontend appelle des chemins relatifs (`/api/coaching/...`). En développement, `proxy.conf.json`
les transmet à `http://localhost:8080`. Aucun réglage CORS n'est donc nécessaire dans le backend.

Le proxy ne sert qu'avec `npm start`. Une mise en ligne demande un serveur qui transmette
`/api/coaching` à la Gateway, ou une configuration CORS.

## Pages

| Adresse | Contenu |
|---|---|
| `/programmes` | Liste, filtre par patient, suppression |
| `/programmes/nouveau` | Création d'un programme |
| `/programmes/{id}` | Détail du programme et gestion de ses séances |
| `/programmes/{id}/modifier` | Modification d'un programme |

Séances, dans la page détail : liste triée par date, ajout, modification, statut
(planifiée, réalisée, annulée) et suppression avec confirmation.
La date d'une séance doit être comprise dans la période du programme.

## Organisation du code (`src/app/coaching`)

| Élément | Rôle |
|---|---|
| `coaching.service.ts` | Seul fichier qui appelle l'API |
| `coaching.models.ts` | Types et enums, identiques aux DTO Java |
| `coaching-error.ts` | Erreurs HTTP (400, 404, 503, réseau) |
| `coaching-shell.ts` | En-tête, navigation et messages |
| `programmes/`, `seances/` | Pages et formulaires |
| `shared/` | Validations, dates, confirmation, notifications |

Les dates sont traitées comme du texte, sans fuseau horaire, comme dans le backend.

`src/app/app.ts`, `app.html`, `app.css` et `api.service.ts` viennent du frontend d'origine :
ils sont conservés mais ne sont pas affichés.

## Limites actuelles

- **Aucune authentification** : les identifiants du patient et du coach sont saisis à la main,
  pour les tests locaux. Le backend vérifie qu'ils existent, pas qui utilise l'application.
- Pas de liste déroulante des patients et des coachs.
- Quitter un formulaire ne demande pas de confirmation.
- Pas de tests automatisés.
- Les messages du backend s'affichent sans accents.
