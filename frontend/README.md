# Santea - interface de test

Interface Angular autonome pour tester le backend Spring Boot sur `http://localhost:8081`.

## Lancer l'interface

```bash
npm install
npm start
```

Ouvrir ensuite `http://localhost:4200`. Le backend doit être démarré séparément.

## Fonctionnalités

- Affiche l'état de connexion et charge la liste des symptômes existants via `GET /api/symptomes`. Un utilisateur peut choisir un symptôme déjà présent, mais ne peut pas modifier le catalogue.
- Crée une journée de santé via `POST /api/journees`; le symptôme sélectionné est lié à cette journée via `POST /api/symptomes-quotidiens`.
- Affiche les symptômes du jour et l'historique de l'utilisateur via `GET /api/journees/user/{userId}`. Une journée existante peut être modifiée ou supprimée depuis l'historique.
- L'IMC est calculé en arrière-plan avec RabbitMQ; l'historique se rafraîchit automatiquement pendant quelques secondes pendant le calcul.
- Les erreurs renvoyées par le backend sont affichées dans l'interface.

L'URL de l'API se configure dans `src/app/api.service.ts`.
