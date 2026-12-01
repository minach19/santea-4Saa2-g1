# Coaching Service — SANTÉA

Microservice Coaching Sportif : programmes sportifs et séances.
Port **8083** · nom Eureka **COACHING-SERVICE** · base MySQL `coaching_db`

## Technologies

| Élément | Version |
|---|---|
| Java | 17 |
| Spring Boot | 4.2.0 |
| Spring Cloud | 2026.0.0 (Eureka Client, OpenFeign) |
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
| Eureka Server (`Backend/eureka-server`) | 8761 | Oui pour trouver User Service |
| User Service (nom Eureka `user`) | variable, trouvé via Eureka | Oui pour créer un programme ou changer de patient/coach |
| API Gateway (`Backend/api-gateway-eureka`) | 8080 | Non |
| Nutrition Service (nom Eureka `nutrition-service`) | variable, trouvé via Eureka | Non : seulement pour lire les plans nutritionnels |
| RabbitMQ | 5672 | Non : désactivé par défaut, voir [RABBITMQ.md](RABBITMQ.md) |

Sans User Service, la création d'un programme répond 503 ; la consultation et les séances fonctionnent.

## Variables d'environnement

| Variable | Obligatoire | Valeur par défaut |
|---|---|---|
| `COACHING_DB_PASSWORD` | **Oui** | aucune |
| `COACHING_DB_USERNAME` | Non | `coaching_user` |
| `COACHING_DB_URL` | Non | `jdbc:mysql://localhost:3306/coaching_db` |
| `EUREKA_URL` | Non | `http://localhost:8761/eureka/` |
| `COACHING_RABBITMQ_ENABLED` | Non | `false` |
| `RABBITMQ_HOST`, `RABBITMQ_PORT` | Non | `localhost`, `5672` |
| `RABBITMQ_USER` | Non | `guest` |
| `RABBITMQ_PASSWORD` | Si RabbitMQ est activé | vide |

Aucun mot de passe ne doit être écrit dans les fichiers du projet.

## Démarrage

**1. Préparer MySQL** (une seule fois, avec un compte administrateur ; remplacer `VOTRE_VALEUR`) :

```sql
CREATE DATABASE IF NOT EXISTS coaching_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'coaching_user'@'localhost' IDENTIFIED BY 'VOTRE_VALEUR';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
  ON coaching_db.* TO 'coaching_user'@'localhost';
```

Hibernate crée les tables `programme` et `seance` au premier démarrage (`ddl-auto=update`, développement uniquement).

**2. Démarrer dans l'ordre** : MySQL, Eureka Server, User Service, Coaching, puis la Gateway.

**3. Lancer Coaching** (PowerShell, avec `JAVA_HOME` sur un JDK 17). Le mot de passe est demandé, sans être écrit dans un fichier :

```powershell
$env:COACHING_DB_PASSWORD = Read-Host 'Mot de passe MySQL de coaching_user'
.\mvnw.cmd spring-boot:run
```

Sous IntelliJ : définir `COACHING_DB_PASSWORD` comme variable d'environnement Windows, puis redémarrer IntelliJ.

**4. Vérifier** : `COACHING-SERVICE` est UP sur http://localhost:8761 et `http://localhost:8083/actuator/health` répond UP.

Le healthcheck Eureka est activé. Comportement attendu, pas encore testé : Coaching passe DOWN si MySQL est indisponible.

Juste après le démarrage, attendre environ 90 secondes avant d'utiliser la Gateway.

Le test `contextLoads` démarre toute l'application : il a besoin de MySQL et de `COACHING_DB_PASSWORD`.
Les autres tests n'ont besoin ni de base ni de RabbitMQ : `.\mvnw.cmd test "-Dtest=!CoachingApplicationTests"`.
Pour compiler sans base : `.\mvnw.cmd -DskipTests package`.

## API REST

Directement sur `http://localhost:8083` ou via la Gateway sur `http://localhost:8080`.

| Méthode | URL | Rôle |
|---|---|---|
| POST | `/api/coaching/programmes` | Créer un programme |
| GET | `/api/coaching/programmes` | Lister (filtre `?patientId=1`) |
| GET | `/api/coaching/programmes/{id}` | Consulter |
| GET | `/api/coaching/programmes/{id}/details` | Consulter avec ses séances |
| GET | `/api/coaching/programmes/{id}/plans-nutritionnels` | Plans nutritionnels du patient (lus dans Nutrition) |
| PUT | `/api/coaching/programmes/{id}` | Modifier |
| DELETE | `/api/coaching/programmes/{id}` | Supprimer, avec ses séances |
| POST | `/api/coaching/programmes/{id}/seances` | Ajouter une séance |
| GET | `/api/coaching/seances` | Lister les séances |
| GET | `/api/coaching/seances/{id}` | Consulter une séance |
| PUT | `/api/coaching/seances/{id}` | Modifier une séance |
| PATCH | `/api/coaching/seances/{id}/statut` | Changer le statut |
| DELETE | `/api/coaching/seances/{id}` | Supprimer une séance |

| Champ | Valeurs |
|---|---|
| `niveau` | `DEBUTANT`, `INTERMEDIAIRE`, `AVANCE` |
| `statut` (programme) | `EN_PREPARATION`, `EN_COURS`, `TERMINE`, `ANNULE` |
| `intensite` | `FAIBLE`, `MODEREE`, `ELEVEE` |
| `statut` (séance) | `PLANIFIEE`, `REALISEE`, `ANNULEE` |

Codes : 200, 201, 204, 400 (données invalides), 404 (introuvable), 503 (User Service ou Nutrition indisponible),
401 et 403 (refus de Nutrition, uniquement pour les plans nutritionnels).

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

## Communication avec User Service

Appel OpenFeign : `GET /api/users/{id}/verification?role=PATIENT` ou `COACH`.

- À la création : le patient et le coach sont vérifiés (existence, compte actif, rôle).
- À la modification : seulement si `patientId` ou `coachId` change.
- Délais : connexion 2 s, lecture 3 s.

## Communication avec Nutrition

**REST (OpenFeign)** : `GET /api/plans/patient/{patientId}` de `nutrition-service`.

- Le jeton `Authorization: Bearer` de l'appelant est transmis à Nutrition, qui décide seul des droits.
- Délais : connexion 2 s, lecture 3 s. Nutrition indisponible : 503, sans effet sur les autres API.
- Aucune boucle : la liste des programmes, lue par Nutrition, n'appelle jamais Nutrition.

Limites constatées avec la branche `nutrition` (c0f7a8d) : cet endpoint répond 500 tant que Nutrition n'est pas compilé
avec `-parameters` (ou ses `@PathVariable` nommés), et seul `ROLE_ADMIN` y est autorisé.

**RabbitMQ** : publie `CoachingProgramCreated` et reçoit `NutritionPlanCreated`. Désactivé par défaut.
Contrat, activation et limites : [RABBITMQ.md](RABBITMQ.md).
