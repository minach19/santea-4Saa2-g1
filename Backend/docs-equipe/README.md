# SANTEA — Backend Spring Boot

Backend composé de microservices Spring Boot. Les profils et leurs données métier restent séparés par service; les appels passent par une API Gateway.

## Architecture du dépôt

```text
SANTEA/
├── Backend/
│   ├── api-gateway/          # Point d'entrée des API
│   ├── pharmacy-service/     # Pharmacies et pharmaciens
│   ├── nutrition-service/
│   ├── coach-service/
│   ├── notification-service/
│   ├── common-model/         # Modèles partagés
│   ├── common-events/        # Événements RabbitMQ partagés
│   └── common-security/      # Sécurité partagée : validation des jetons Keycloak
├── Documentation/            # Documentation du projet
├── Frontend/                 # Dossier réservé à l'interface
├── docker-compose.yml        # Services, bases et infrastructure locale
├── Dockerfile                # Image des microservices Spring Boot
└── pom.xml                   # Agrégateur Maven
```

Le dossier `Frontend/` est actuellement réservé à l'interface; le client décrit ici est Swagger UI.

## Architecture technique

```mermaid
flowchart LR
    Client[Swagger UI / client HTTP] --> Gateway[API Gateway<br/>port 8088]
    Gateway --> Pharmacie[Pharmacy Service]
    Gateway --> Nutrition[Nutrition Service]
    Gateway --> Coach[Coach Service]
    Gateway --> Notification[Notification Service]

    Pharmacie --> PG3[(PostgreSQL)]
    Pharmacie -. événements .-> RabbitMQ
    RabbitMQ --> Notification
```

| Service | Responsabilité | Base |
|---|---|---|
| `api-gateway` | Point d’entrée HTTP et routage des API | — |
| `pharmacy-service` | Pharmacies (le pharmacien est un utilisateur de `user-service`, rôle PHARMACIEN, référencé par `pharmacienId`) | PostgreSQL |
| `nutrition-service` | Annuaire en lecture seule des nutritionnistes, lus dans `user-service` (rôle NUTRITIONNISTE) | — |
| `coach-service` | Annuaire en lecture seule des coachs, lus dans `user-service` (rôle COACH) | — |
| `notification-service` | Consommation des événements | RabbitMQ |

### Modules Maven partagés

| Module | Rôle |
|---|---|
| `common-model` | Modèle de compte commun, validation et hachage BCrypt |
| `common-events` | Publication et configuration des événements RabbitMQ |
| `common-security` | Configuration Spring Security : validation des jetons JWT du realm Keycloak `santea` et rôles `realm_access.roles` en `ROLE_xxx` |

## Technologies et dépendances

- **Langage et build :** Java 17 et Maven; versions gérées par le POM racine.
- **Framework :** Spring Boot 3.4.4 et Spring Cloud 2024.0.1.
- **API :** Spring Web, Spring Cloud Gateway, validation Jakarta et JSON.
- **Sécurité :** Spring Security, OAuth2 Resource Server; jetons émis par Keycloak (realm `santea`).
- **Persistance :** Spring Data JPA avec PostgreSQL (pharmacies). Les personnes vivent uniquement dans `user-service`.
- **Messagerie :** Spring AMQP et RabbitMQ.
- **Documentation API :** Springdoc OpenAPI / Swagger UI.
- **Outils :** Lombok, Docker et Docker Compose.

### Dépendances par module

| Module | Dépendances principales |
|---|---|
| `api-gateway` | Spring Cloud Gateway, Spring Boot Actuator |
| `pharmacy-service` | Spring Web, Spring Data JPA, Validation, pilote PostgreSQL |
| `nutrition-service`, `coach-service` | Spring Web, Validation, Eureka, client REST équilibré |
| `notification-service` | Spring Boot, Spring AMQP, `common-events` |
| Services métier | `common-model`, `common-events`, `common-security` |
| `common-model` | API JPA et Validation, annotations Jackson, BCrypt |
| `common-events` | Spring AMQP et support JSON |
| `common-security` | Spring Security et OAuth2 Resource Server |

## Démarrage local

Prérequis : Docker Desktop avec le moteur Linux démarré.

Keycloak doit tourner sur `http://localhost:8180` avec le realm `santea` : les services valident les jetons de ce realm (`SANTEA_SECURITY_JWT_ISSUER_URI` pour changer l'adresse).

Démarre les services :

```powershell
docker compose up -d --build
```

Swagger UI : [http://localhost:8088/swagger-ui/index.html](http://localhost:8088/swagger-ui/index.html)

Les routes de la passerelle exigent un jeton Keycloak ayant le rôle `ADMIN` pour les services de profils.

Pour arrêter les services sans effacer les données :

```powershell
docker compose down
```

Les mots de passe et ports configurés dans Docker Compose sont prévus pour le développement local seulement.
