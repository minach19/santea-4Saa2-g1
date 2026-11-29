# Eureka Server SANTÉA

Serveur Eureka commun à tous les microservices SANTÉA (annuaire des services).

| Élément | Valeur |
|---|---|
| Spring Boot | 4.2.0 |
| Spring Cloud | 2026.0.0 |
| Java | 17 |
| Port | 8761 |
| Tableau de bord | http://localhost:8761 |

## Démarrer

```powershell
.\mvnw.cmd spring-boot:run
```

(Java 17 doit être disponible : `JAVA_HOME` défini, ou lancement depuis IntelliJ.)

## Enregistrer un microservice

Dans le microservice : dépendance `spring-cloud-starter-netflix-eureka-client`, puis

```properties
spring.application.name=mon-service
eureka.client.service-url.defaultZone=${EUREKA_URL:http://localhost:8761/eureka/}
```

## Ports SANTÉA

| Composant | Port |
|---|---|
| API Gateway | 8080 |
| Coaching (`coaching-service`) | 8083 |
| Eureka Server | 8761 |
