# Coaching Service — SANTÉA

Microservice Coaching Sportif : programmes sportifs et séances.
Port **8083** · nom Eureka **COACHING-SERVICE** · base MySQL `coaching_db` · API protégée par Keycloak (JWT)

## Technologies

| Élément | Version |
|---|---|
| Java | 17 |
| Spring Boot | 4.2.0 |
| Spring Cloud | 2026.0.0 (Eureka Client, OpenFeign) |
| Sécurité | Spring Security OAuth2 Resource Server (jetons Keycloak) |
| Messagerie | Spring AMQP / RabbitMQ (désactivé par défaut) |
| Base de données | MySQL (testé avec 26.10, lancé depuis XAMPP) |

## Entités

Deux entités métier, en relation 1–N (un programme possède plusieurs séances) :

- **ProgrammeSportif** : `patientId`, `coachId`, `titre`, `description`, `objectifSportif`, `niveau`, `dateDebut`, `dateFin`, `dureeSemaines`, `statut`
- **Seance** : `titre`, `description`, `datePrevue`, `duree` (minutes), `intensite`, `statut`

`patientId` et `coachId` sont des identifiants externes, gérés par User Service.

## Dépendances pour fonctionner

| Composant | Port | Obligatoire |
|---|---|---|
| MySQL | 3306 | Oui |
| Eureka Server (`eureka-server`) | 8761 | Oui pour trouver User Service et Nutrition |
| Keycloak, realm `santea` | 8180 | Oui pour appeler l'API (jetons) ; Coaching démarre même sans Keycloak |
| User Service (nom Eureka `user`) | trouvé via Eureka | Oui pour créer un programme ou changer de patient ou de coach |
| API Gateway (`api-gateway`) | **8089** | Non (accès normal du frontend) |
| Nutrition Service (nom Eureka `nutrition-service`) | trouvé via Eureka | Non : seulement pour lire les plans nutritionnels |
| RabbitMQ | 5672 | Non : désactivé par défaut, voir [RABBITMQ.md](RABBITMQ.md) |

Sans User Service, la création d'un programme répond 503 ; la consultation et les séances fonctionnent.

## Variables d'environnement

| Variable | Obligatoire | Valeur par défaut |
|---|---|---|
| `COACHING_DB_PASSWORD` | **Oui** | aucune |
| `COACHING_DB_USERNAME` | Non | `coaching_user` |
| `COACHING_DB_URL` | Non | `jdbc:mysql://localhost:3306/coaching_db` |
| `KEYCLOAK_ISSUER_URI` | Non | `http://localhost:8180/realms/santea` |
| `EUREKA_URL` | Non | `http://localhost:8761/eureka/` |
| `COACHING_RABBITMQ_ENABLED` | Non | `false` |
| `RABBITMQ_HOST`, `RABBITMQ_PORT` | Non | `localhost`, `5672` |
| `RABBITMQ_USER` | Non | `guest` |
| `RABBITMQ_PASSWORD` | Si RabbitMQ est activé | vide |
| `SPRING_RABBITMQ_VIRTUAL_HOST` | Non | `/` |
| `CONFIG_SERVER_URL` | Non | `http://localhost:8888` (facultatif) |
| `COACHING_MAIL_ENABLED` | Non | `false` (email au nutritionniste désactivé) |
| `MAIL_USERNAME` | Si l'email est activé | adresse Gmail expéditrice |
| `MAIL_PASSWORD` | Si l'email est activé | mot de passe d'application Google |
| `COACHING_MAIL_REDIRECTION` | Non | vide (démo : envoie tous les emails à cette adresse) |

Aucun mot de passe ne doit être écrit dans les fichiers du projet. Les secrets locaux peuvent être placés dans
`~/santea-secrets.properties` (hors du dépôt, lu automatiquement s'il existe), par exemple `MAIL_PASSWORD=...`.

## Démarrage

**1. Préparer MySQL** (une seule fois, avec un compte administrateur ; remplacer `VOTRE_VALEUR`) :

```sql
CREATE DATABASE IF NOT EXISTS coaching_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'coaching_user'@'localhost' IDENTIFIED BY 'VOTRE_VALEUR';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
  ON coaching_db.* TO 'coaching_user'@'localhost';
```

Hibernate crée les tables `programme` et `seance` au premier démarrage (`ddl-auto=update`, développement uniquement).

**2. Démarrer dans l'ordre** : MySQL, Keycloak, Eureka Server, User Service, Coaching, puis la Gateway.

**3. Lancer Coaching** (PowerShell, avec `JAVA_HOME` sur un JDK 17). Le mot de passe est demandé, sans être écrit dans un fichier :

```powershell
$env:COACHING_DB_PASSWORD = Read-Host 'Mot de passe MySQL de coaching_user'
.\mvnw.cmd spring-boot:run
```

Sous IntelliJ : définir `COACHING_DB_PASSWORD` comme variable d'environnement Windows, puis redémarrer IntelliJ.

**4. Vérifier** : `COACHING-SERVICE` est UP sur http://localhost:8761 et `http://localhost:8083/actuator/health` répond UP.
Juste après le démarrage, attendre environ 90 secondes avant d'utiliser la Gateway.

## Sécurité (Keycloak, JWT)

| Point | Règle |
|---|---|
| Jeton | `Authorization: Bearer <jeton>` : signature (clés du realm), émetteur (`KEYCLOAK_ISSUER_URI`) et expiration vérifiés |
| `/api/coaching/**` | rôle de realm **`COACH`** ou **`ADMIN`** (claim `realm_access.roles`) ; les rôles de client sont ignorés |
| Publics | `/actuator/health`, `/actuator/info`, requêtes `OPTIONS` (CORS) |
| Sans jeton, jeton invalide ou expiré | **401** ProblemDetail, en-tête `WWW-Authenticate: Bearer` (raison du refus non détaillée) |
| Mauvais rôle | **403** ProblemDetail |
| Sessions | aucune (API sans état) |

Coaching n'a pas besoin de Keycloak pour démarrer : les clés publiques sont lues au premier appel.
Le frontend collectif ajoute le jeton automatiquement (intercepteur Angular).

## Tests

```powershell
.\mvnw.cmd test "-Dtest=!CoachingApplicationTests"
```

178 tests sans base de données ni broker : sécurité (vrais jetons signés : 401, 403, CRUD autorisé), RabbitMQ
(contrat JSON, publication, réception, DLQ, pannes), service des programmes, calcul de la durée, règle
d'adaptation au régime, email au nutritionniste, service d'adaptation, génération du planning, statistiques,
charge d'entraînement et ajustement selon le ressenti (RPE).
Le test `contextLoads` (`CoachingApplicationTests`) démarre toute l'application : il a besoin de MySQL et de
`COACHING_DB_PASSWORD` ; à lancer seulement sur une base de test.
Pour compiler sans base : `.\mvnw.cmd -DskipTests package`.

## API REST

Via la Gateway sur `http://localhost:8089`, ou directement sur `http://localhost:8083`. Toutes les routes exigent un jeton.

| Méthode | URL | Rôle |
|---|---|---|
| POST | `/api/coaching/programmes` | Créer un programme |
| GET | `/api/coaching/programmes` | Lister (filtre `?patientId=1`) |
| GET | `/api/coaching/programmes/{id}` | Consulter |
| GET | `/api/coaching/programmes/{id}/details` | Consulter avec ses séances |
| GET | `/api/coaching/programmes/{id}/plans-nutritionnels` | Plans nutritionnels du patient (lus dans Nutrition) |
| GET | `/api/coaching/programmes/{id}/adaptation-regime` | Adaptation au régime (200, ou 204 si aucune) |
| POST | `/api/coaching/programmes/{id}/generer-seances` | Générer le planning (201, ou 200 si rien à ajouter) |
| GET | `/api/coaching/programmes/{id}/statistiques` | Progression du programme |
| GET | `/api/coaching/programmes/{id}/charge` | Charge d'entraînement par semaine et alerte |
| GET | `/api/coaching/programmes/{id}/ajustements` | Ajustements automatiques selon le ressenti |
| PUT | `/api/coaching/programmes/{id}` | Modifier |
| DELETE | `/api/coaching/programmes/{id}` | Supprimer, avec ses séances |
| POST | `/api/coaching/programmes/{id}/seances` | Ajouter une séance |
| GET | `/api/coaching/seances` | Lister les séances |
| GET | `/api/coaching/seances/{id}` | Consulter une séance |
| PUT | `/api/coaching/seances/{id}` | Modifier une séance |
| PATCH | `/api/coaching/seances/{id}/statut` | Changer le statut (`{"statut":"REALISEE","rpe":8}`) |
| DELETE | `/api/coaching/seances/{id}` | Supprimer une séance |

| Champ | Valeurs |
|---|---|
| `niveau` | `DEBUTANT`, `INTERMEDIAIRE`, `AVANCE` |
| `statut` (programme) | `EN_PREPARATION`, `EN_COURS`, `TERMINE`, `ANNULE` |
| `intensite` | `FAIBLE`, `MODEREE`, `ELEVEE` |
| `statut` (séance) | `PLANIFIEE`, `REALISEE`, `ANNULEE` |

Codes : 200, 201, 204, 400 (données invalides), 401 (jeton absent ou invalide), 403 (rôle insuffisant),
404 (introuvable), 503 (User Service ou Nutrition indisponible).

Exemple :

```json
{
  "patientId": 1,
  "coachId": 4,
  "titre": "Remise en forme",
  "objectifSportif": "Endurance",
  "niveau": "DEBUTANT",
  "dateDebut": "2026-12-01",
  "dateFin": "2027-01-31",
  "dureeSemaines": 9
}
```

**Durée** : quand `dateFin` est renseignée, `dureeSemaines` est calculée à partir des dates (semaines entamées,
minimum 1) et la valeur envoyée est ignorée. Sans `dateFin`, la durée saisie est conservée. Au démarrage,
`CorrectionDureeProgrammes` remet en cohérence les programmes déjà enregistrés.

## Communication avec User Service

Appel OpenFeign : `GET /api/users/{id}/verification?role=PATIENT` ou `COACH` (endpoint public de User Service).

- À la création : le patient et le coach sont vérifiés (existence, compte actif, rôle).
- À la modification : seulement si `patientId` ou `coachId` change.
- Délais : connexion 2 s, lecture 3 s. User Service indisponible : 503, rien n'est enregistré.
- Email du nutritionniste : `GET /api/users/{id}/contact` (professionnels actifs seulement ; route bloquée par la
  Gateway, appel interne uniquement).

## Communication avec Nutrition

**REST (OpenFeign)** : `GET /api/plans/patient/{patientId}` et `GET /api/plans/{id}` de `nutrition-service`.

- Le jeton `Authorization: Bearer` de l'appelant est transmis à Nutrition. Le Nutrition du projet collectif ne
  vérifie pas encore les jetons : l'appel fonctionne, avec ou sans.
- Délais : connexion 2 s, lecture 3 s. Nutrition indisponible : 503, sans effet sur les autres API.
- Seuls les plans du patient du programme sont renvoyés.
- Aucune boucle : Coaching n'appelle Nutrition que pour cet endpoint.

**RabbitMQ** : publie `CoachingProgramCreated` et reçoit `NutritionPlanCreated` et `NutritionPlanUpdated`
(exchange `santea.domain.events`). Désactivé par défaut.
Contrat, activation et limites : [RABBITMQ.md](RABBITMQ.md).

## Adaptation au régime alimentaire (correction du 19/12/2026)

Coaching prend le régime alimentaire du patient dans Nutrition, selon l'objectif du plan, adapte ses programmes
sportifs puis envoie un email au nutritionniste du plan.

| Déclencheur | Ce que fait Coaching |
|---|---|
| `NutritionPlanCreated` / `NutritionPlanUpdated` (RabbitMQ) | lit le plan (`GET /api/plans/{id}`), adapte les programmes `EN_PREPARATION` / `EN_COURS` du patient, envoie l'email |
| Création ou modification d'un programme par le coach | prend le plan `ACTIF` le plus récent du patient (sinon `BROUILLON`), adapte le programme, envoie l'email |

Règle (`RegleAdaptation`), d'après l'objectif nutritionnel :

| Objectif | Intensité conseillée | Séances / semaine |
|---|---|---|
| Perte de poids | Modérée | 5 |
| Prise de masse | Élevée (Modérée si moins de 1500 kcal/jour) | 4 |
| Santé métabolique (diabète, cholestérol, tension…) | Faible | 5 |
| Équilibre (autre) | Modérée | 3 |

L'adaptation est enregistrée dans la table `adaptation_regime` (une par programme) et affichée dans le détail du
programme de l'espace coach. Les séances déjà planifiées ne sont pas modifiées. Sans Nutrition, User ou serveur
mail, le CRUD continue de fonctionner : l'événement va en DLQ ou l'email est simplement marqué « non envoyé ».

## Fonctions métier avancées

| Fonction | Règles |
|---|---|
| **Génération automatique des séances** (`PlanificateurSeances`) | D'aujourd'hui (ou du début) à la fin du programme ; rythme et intensité de l'adaptation au régime, sinon du niveau (débutant 3 × faible, intermédiaire 4 × modérée, avancé 5 × élevée) ; au plus 6 par semaine, dimanche au repos ; durée 30/45/60 min selon l'intensité ; jamais deux séances élevées deux jours de suite ; un jour qui a déjà une séance n'est pas touché ; refusée pour un programme terminé ou annulé. |
| **Statistiques de progression** (`CalculSuivi`) | Réalisées, manquées (planifiées dont la date est passée), à venir, annulées ; taux de réalisation ; minutes ; avancement dans le temps comparé à l'avancement réel → `EN_RETARD` / `EN_AVANCE` au-delà de 15 points d'écart ; ressenti moyen. |
| **Charge d'entraînement** (`CalculSuivi`) | Charge d'une séance = durée × intensité (1, 2, 3), par semaine du programme ; alerte `SURENTRAINEMENT` si la charge prévue augmente de plus de 20 % d'une semaine à l'autre, `BAISSE_ACTIVITE` si elle baisse de plus de 40 % (semaine commencée et complète). |
| **Ajustement selon le ressenti (RPE)** (`RegleAjustementRpe`, `AjustementRpeService`) | Quand une séance passe en `REALISEE`, le coach note l'effort ressenti de 1 à 10. Deux RPE ≥ 8 d'affilée : intensité des séances planifiées à venir baissée d'un niveau ; deux RPE ≤ 4 : augmentée d'un niveau, sans dépasser l'intensité conseillée par l'adaptation au régime. Chaque ajustement est enregistré (table `ajustement_intensite`) ; le suivant ne regarde que les séances évaluées après lui. |

## Intégration dans le dépôt d'équipe

Ce que Coaching attend des autres services (non inclus dans cette branche) :

- **Nutrition** : `GET /api/plans/{id}` et `GET /api/plans/patient/{patientId}` ; publier `NutritionPlanCreated`
  et `NutritionPlanUpdated` sur `santea.domain.events` avec `payload = {planId, patientId, nutritionistId}`
  (`NutritionPlanUpdated` après une modification du plan ou de ses repas).
- **User** : `GET /api/users/{id}/verification?role=...` et `GET /api/users/{id}/contact` → `{id, prenom, nom, email, role}`.
- **API Gateway** : route `/api/coaching/**` vers `lb://COACHING-SERVICE` ; bloquer `/api/users/*/contact` depuis l'extérieur.
- **Frontend** : le dossier `santea-frontend/src/app/features/coach/` utilise `core/services/api-url`,
  `core/services/auth.service`, `core/services/user.service` et `shared/notification-bell/notification-bell`,
  et se branche dans `app.routes.ts` :

```ts
{
  path: 'coach',
  canActivate: [authGuard, roleGuard('coach')],
  loadChildren: () => import('./features/coach/coach.routes').then((m) => m.COACH_ROUTES)
},
```

## Limites connues

- **Autorisations par coach** : tout utilisateur `COACH` voit et modifie tous les programmes (aucun filtre par
  `coachId`) ; les patients n'ont pas accès à leurs programmes par cette API.
- **Jetons** : l'audience (`aud`) n'est pas vérifiée ; un jeton reste valable jusqu'à son expiration après la déconnexion.
- **RabbitMQ** : pas d'outbox (événement perdu si le broker reste indisponible), voir [RABBITMQ.md](RABBITMQ.md).
- Si Nutrition devait un jour appeler Coaching en REST, il devrait transmettre un jeton `COACH` ou `ADMIN`.
