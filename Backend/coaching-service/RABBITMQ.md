# RabbitMQ entre Coaching et Nutrition

Désactivé par défaut. Sans broker, Coaching fonctionne normalement et ne tente aucune connexion.

## Activer

Avec un serveur RabbitMQ démarré, définir des variables d'environnement (aucun mot de passe dans les fichiers) :

| Variable | Valeur |
|---|---|
| `COACHING_RABBITMQ_ENABLED` | `true` |
| `RABBITMQ_HOST`, `RABBITMQ_PORT` | `localhost`, `5672` par défaut |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | compte du broker (`guest` et vide par défaut) |

Coaching et Nutrition doivent utiliser le même broker et le même vhost (`/`).

## Contrat

| Élément | Valeur |
|---|---|
| Exchange | `santea.domain.events` (topic, durable) |
| Publié par Coaching | `CoachingProgramCreated`, routing key identique, à la création d'un programme |
| Reçu par Coaching | `NutritionPlanCreated`, queue `santea.coaching.nutrition` |
| Messages refusés | queue `santea.coaching.nutrition.dlq` |
| En-tête `__TypeId__` | `com.santea.shared.events.DomainEvent` |

```json
{"eventId":"uuid","eventType":"CoachingProgramCreated","occurredAt":"2026-12-01T12:02:27.671Z",
 "aggregateId":"66","payload":{"programmeId":66,"patientId":7,"coachId":4}}
```

Seuls des identifiants circulent : `santea.notifications` reçoit tous les événements de l'exchange.
Coaching ne déclare pas la queue `santea.nutrition.coaching` : Nutrition doit avoir démarré une fois.
À la réception, Coaching contrôle les champs et écrit un log. Il n'enregistre rien, ne publie rien et n'appelle pas
Nutrition : aucune boucle n'est possible.

## Limites de livraison (pas d'outbox)

L'événement est envoyé après la validation en base, en arrière-plan. La création d'un programme n'attend jamais
RabbitMQ et ne dépend pas de lui. En contrepartie, le programme est conservé mais **l'événement est perdu** si :

- RabbitMQ reste indisponible après 1 essai et 3 nouveaux essais (attentes de 1, 2 puis 4 s) ;
- plus de 100 envois attendent déjà (les suivants sont abandonnés) ;
- Coaching s'arrête brutalement entre la validation et l'envoi ;
- le broker refuse le message, ou aucune queue ne l'attend ;
- RabbitMQ n'était pas activé à ce moment-là.

Les pertes constatées par Coaching sont écrites dans ses logs avec l'`eventId`, sauf l'arrêt brutal et RabbitMQ désactivé.
« Evenement publie » signifie que le broker l'a accepté et qu'au moins une queue l'a reçu, pas que Nutrition l'a traité.

Un nouvel essai peut livrer deux fois le même événement : le consommateur doit se servir de `eventId`.
Coaching ignore les 1000 derniers `eventId` déjà reçus ; cette mémoire est vide après un redémarrage.

Garantir la livraison demanderait une table d'attente (outbox), donc une troisième entité : choix non retenu.
Nutrition peut toujours relire les programmes par `GET /api/coaching/programmes?patientId=...`.

## Comportement vérifié avec un vrai broker

Vérifié le 1er décembre 2026 avec RabbitMQ 4.4.1 (Erlang 27) et Nutrition (branche `nutrition`, c0f7a8d) :

- broker absent, arrêté ou identifiants refusés : Coaching démarre, crée les programmes et se reconnecte seul
  au retour du broker (de mauvais identifiants se corrigent dans les variables, puis redémarrage) ;
- service destinataire arrêté : sa queue durable garde les messages, même après un arrêt brutal du broker ;
- queue `santea.coaching.nutrition` déjà créée avec d'autres réglages (`PRECONDITION_FAILED` dans les logs) : Coaching
  fonctionne, mais les messages refusés ne vont plus en DLQ. Vider puis supprimer cette queue pour qu'il la recrée.

## Tests

Sans broker ni base de données :

```
.\mvnw.cmd test "-Dtest=!CoachingApplicationTests"
```

`CoachingApplicationTests` (test généré au départ) démarre l'application complète et se connecte à `coaching_db`.
