# User Service — SANTÉA (microservice commun)
Responsable : Emna Belhassen · Spring Boot + MongoDB `user_db` · port **8086** · nom Eureka **USER**

## Rôle
Microservice commun qui centralise **tous les utilisateurs** de la plateforme.
Une **seule entité `User`** : les acteurs sont différenciés par leur **rôle**
(`PATIENT`, `MEDECIN`, `NUTRITIONNISTE`, `COACH`, `PHARMACIEN`, `ADMIN`).
Les autres microservices ne recréent pas d'entité Patient / Médecin : ils gardent seulement l'id (`patientId`, `doctorId`…).

## Entité User
| Attribut | Type | Remarque |
|---|---|---|
| id | Long | 1, 2, 3… (référencé par les autres services) |
| nom, prenom | String | |
| email | String | unique |
| telephone | String | |
| dateNaissance | LocalDate | |
| role | Role (enum) | PATIENT, MEDECIN, NUTRITIONNISTE, COACH, PHARMACIEN, ADMIN |
| specialite | String | optionnel (professionnels) |
| statut | StatutCompte (enum) | ACTIF, SUSPENDU |
| dateCreation | LocalDateTime | |
| derniereActivite | LocalDateTime | mise à jour par `consultation.completed` |

## API REST (`/api/users`)
| Méthode | URL | Rôle |
|---|---|---|
| POST | /api/users | créer (publie `user.created`) |
| GET | /api/users?role=MEDECIN | lister (filtre optionnel par rôle) |
| GET | /api/users/{id} | détail |
| GET | /api/users/email/{email} | par email |
| GET | /api/users/recherche?q=ben | recherche nom / prénom |
| PUT | /api/users/{id} | modifier |
| PATCH | /api/users/{id}/statut | suspendre / réactiver (publie `user.status.changed`) |
| DELETE | /api/users/{id} | supprimer (vérifie les RDV via OpenFeign, publie `user.deleted`) |
| GET | /api/users/{id}/verification?role=PATIENT | **pour les autres services** : existe ? actif ? bon rôle ? |
| GET | /api/users/statistiques | back-office admin |

Codes : 201, 200, 204, 400 (validation), 404, 409 (email déjà utilisé / RDV en cours), 503 (Appointment indisponible).

## Communication synchrone (REST / OpenFeign)
**Exposé aux autres services** : `GET /api/users/{id}/verification?role=...`
Réponse : `{ "id": 1, "existe": true, "actif": true, "role": "PATIENT", "roleValide": true }`

Exemple de client Feign à mettre chez les autres membres :
```java
@FeignClient(name = "user")
public interface UserClient {
    @GetMapping("/api/users/{id}/verification")
    UserVerification verifier(@PathVariable("id") Long id, @RequestParam("role") String role);
}
```

**Consommé par User Service** : `User → Appointment`
Avant de supprimer un patient ou un médecin : `GET /api/rendezvous/patient/{id}` (ou `/medecin/{id}`)
- RDV `PENDING` ou `CONFIRMED` → **409**, suppression refusée (suspendre le compte à la place)
- Appointment éteint / injoignable → **503**, message clair (gestion de l'indisponibilité)
- 404 → aucun RDV → suppression autorisée

⚠️ À aligner avec la responsable d'Appointment : nom Eureka (`sante.services.appointment=appointment`) et URL.

## Communication asynchrone (RabbitMQ)
Exchange topic commun : `sante.exchange`

**Publiés par User Service** (producteur) :
| Routing key | Quand | Consommateur |
|---|---|---|
| `user.created` | création d'un compte | Communication Service (message de bienvenue) |
| `user.status.changed` | suspension / réactivation | Communication Service, autres services |
| `user.deleted` | suppression | autres services |

Structure du message :
```json
{ "eventId": "uuid", "type": "USER_CREATED", "userId": 8, "nom": "Haddad", "prenom": "Nour",
  "email": "nour.haddad@santea.tn", "role": "PATIENT", "statut": "ACTIF", "date": "2026-11-29T10:00:00" }
```

**Consommé par User Service** : `consultation.completed` (producteur : Appointment Service)
File durable `user.consultation-completed.queue`. Message attendu :
```json
{ "eventId": "uuid", "patientId": 1, "doctorId": 2 }
```
→ met à jour `derniereActivite` du patient et du médecin.
- **Pas de traitement en double** : chaque `eventId` traité est enregistré dans `evenements_traites` ; un doublon est ignoré.
- **Erreurs** : 3 essais puis rejet (pas de boucle infinie). RabbitMQ en panne à la publication → l'opération sur l'utilisateur n'est pas annulée, un warning est écrit dans les logs.

## Lancer
1. Docker Desktop : `sante-mongo` ▶ et `sante-rabbitmq` ▶
2. `eureka-server` → Run → http://localhost:8761
3. `UserServiceApplication` → Run
4. Vérifier :
   - http://localhost:8761 → **USER** UP
   - http://localhost:8086/swagger-ui.html
   - http://localhost:8086/api/users → 7 utilisateurs de test (ids 1 à 7)
   - http://localhost:8086/actuator/health → mongo, rabbit, users UP
   - http://localhost:8086/actuator/info

## Tester l'événement consommé sans Appointment
RabbitMQ : http://localhost:15672 (guest/guest) → Exchanges → `sante.exchange` → **Publish message**
- Routing key : `consultation.completed`
- Properties : `content_type` = `application/json`
- Payload : `{"eventId":"test-1","patientId":1,"doctorId":2}`

Puis `GET /api/users/1` → `derniereActivite` est remplie.
Republier **le même** message → ignoré (log « deja traite : ignore (doublon) »).
