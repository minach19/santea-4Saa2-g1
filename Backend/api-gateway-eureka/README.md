# API Gateway SANTÉA

Point d'entrée unique vers les microservices SANTÉA.

| Élément | Valeur |
|---|---|
| Spring Boot | 4.2.0 |
| Spring Cloud | 2026.0.0 |
| Java | 17 |
| Port | 8080 |
| Nom dans Eureka | `api-gateway` |

## Démarrer

Ordre conseillé : Eureka Server (8761), les microservices, puis la Gateway.

```powershell
.\mvnw.cmd spring-boot:run
```

(Java 17 doit être disponible : `JAVA_HOME` défini, ou lancement depuis IntelliJ.)

## Routes

| Chemin | Service Eureka |
|---|---|
| `/api/coaching/**` | `lb://coaching-service` |

## Ajouter un microservice

1. Le service s'enregistre dans Eureka avec son `spring.application.name`.
2. Ajouter une route dans `src/main/resources/application.yml` :

```yaml
- id: nom-service
  uri: lb://nom-service
  predicates:
    - Path=/api/nom/**
```
