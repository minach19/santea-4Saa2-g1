# RabbitMQ entre Coaching et Nutrition

Désactivé par défaut, dans Coaching comme dans Nutrition. Sans broker, les deux services fonctionnent normalement
et ne tentent aucune connexion.

## Activer

Avec un serveur RabbitMQ démarré, définir des variables d'environnement (aucun mot de passe dans les fichiers) :

| Variable | Coaching | Nutrition |
|---|---|---|
| Activation | `COACHING_RABBITMQ_ENABLED=true` | `NUTRITION_RABBITMQ_ENABLED=true` |
| Broker | `RABBITMQ_HOST`, `RABBITMQ_PORT` (`localhost`, `5672` par défaut) | idem |
| Compte | `RABBITMQ_USER`, `RABBITMQ_PASSWORD` (`guest` et vide par défaut) | idem |
| Vhost | `SPRING_RABBITMQ_VIRTUAL_HOST` (`/` par défaut) | `RABBITMQ_VHOST` (`/` par défaut) |

Coaching et Nutrition doivent utiliser le **même broker et le même vhost**. Le compte doit pouvoir déclarer et lire
les objets `santea.*` et écrire dans l'exchange par défaut (`amq.default`, utilisé par les DLQ).

## Contrat

| Élément | Valeur |
|---|---|
| Exchange | `santea.domain.events` (topic, durable), déclaré par les deux services |
| Coaching → Nutrition | `CoachingProgramCreated` (routing key identique), à la création d'un programme |
| Queue de Nutrition | `santea.nutrition.coaching`, durable, DLQ `santea.nutrition.coaching.dlq` (déclarée par Nutrition) |
| Nutrition → Coaching | `NutritionPlanCreated` (routing key identique), à la création d'un plan |
| Nutrition → Coaching | `NutritionPlanUpdated` (routing key identique), à la modification d'un plan ou de ses repas |
| Queue de Coaching | `santea.coaching.nutrition`, durable, DLQ `santea.coaching.nutrition.dlq` (déclarée par Coaching) |
| Format | JSON, messages persistants, en-tête `__TypeId__` = `com.santea.shared.events.DomainEvent` |

```json
{"eventId":"1269c428-85ae-4543-ba70-acd2ff229beb","eventType":"CoachingProgramCreated",
 "occurredAt":"2026-12-06T16:19:14.456514100Z","aggregateId":"161","payload":{"patientId":7,"programmeId":161,"coachId":4}}
{"eventId":"c1c20ffe-093e-4ac1-a843-1409712fb246","eventType":"NutritionPlanCreated",
 "occurredAt":"2026-12-06T16:19:18.348831200Z","aggregateId":"104","payload":{"patientId":7,"nutritionistId":3,"planId":104}}
```

Seuls des identifiants circulent : ni jeton JWT, ni titre, ni objectif, ni autre donnée de santé.
Chaque service déclare sa propre queue : l'autre doit avoir démarré une fois pour que ses messages soient gardés.

À la réception, chaque service contrôle les champs et écrit un log. Il n'enregistre rien, ne publie rien et n'appelle
pas l'autre service : aucune boucle n'est possible, et aucun jeton n'est nécessaire.

## Sécurité

Les échanges RabbitMQ ne passent pas par Spring Security : Coaching, protégé par Keycloak, reçoit et publie normalement.
L'accès au broker est protégé par son propre compte (`RABBITMQ_USER`, `RABBITMQ_PASSWORD`).

## Messages invalides et doublons

- Message mal formé, champ absent, identifiant non entier ou nul, type inattendu : refusé sans relecture et envoyé
  dans la DLQ du service (en-tête `x-death`, raison `rejected`).
- Doublon (même `eventId`) : traité une seule fois ; chaque service garde en mémoire les 1000 derniers `eventId`,
  mémoire vidée au redémarrage.

## Limites de livraison (pas d'outbox)

L'événement est envoyé après la validation en base, en arrière-plan. La création d'un programme ou d'un plan n'attend
jamais RabbitMQ et ne dépend pas de lui. En contrepartie, la donnée est conservée mais **l'événement est perdu** si :

- RabbitMQ reste indisponible après 1 essai et 3 nouveaux essais (attentes de 1, 2 puis 4 s) ;
- plus de 100 envois attendent déjà (les suivants sont abandonnés) ;
- le service s'arrête brutalement entre la validation et l'envoi ;
- le broker refuse le message, ou aucune queue ne l'attend ;
- RabbitMQ n'était pas activé à ce moment-là.

Les pertes constatées sont écrites dans les logs avec l'`eventId`, sauf l'arrêt brutal et RabbitMQ désactivé.
« Evenement publie » signifie que le broker l'a accepté et qu'au moins une queue l'a reçu, pas que l'autre service l'a traité.

Garantir la livraison demanderait une table d'attente (outbox), donc une troisième entité dans Coaching : choix non retenu.
Nutrition peut toujours relire les programmes par `GET /api/coaching/programmes?patientId=...` (avec un jeton `COACH` ou `ADMIN`).

## Comportement vérifié avec un vrai broker

Vérifié le **6 décembre 2026** avec RabbitMQ 4.4.1, dans un vhost isolé, avec Coaching sécurisé et le Nutrition du
projet collectif (60 vérifications réussies) :

- échanges dans les deux sens, confirmés par le broker, y compris 20 créations en parallèle de chaque côté ;
- doublons traités une fois ; 14 messages invalides par service envoyés en DLQ ;
- message non routé et refus du broker signalés dans les logs ;
- broker arrêté : créations en moins de 0,2 s, pertes signalées, reconnexion automatique au retour du broker ;
- service destinataire arrêté : sa queue garde les messages, reçus une seule fois au redémarrage ;
- identifiants RabbitMQ refusés : le service démarre quand même et réessaie ;
- queue déjà créée avec d'autres réglages (`PRECONDITION_FAILED` dans les logs) : le service fonctionne, mais les
  messages refusés ne vont plus en DLQ. Vider puis supprimer cette queue pour qu'elle soit recréée.

## Tests

Sans broker ni base de données :

```
.\mvnw.cmd test "-Dtest=!CoachingApplicationTests"
```

`CoachingApplicationTests` (test généré au départ) démarre l'application complète et se connecte à `coaching_db`.
