# Roadmap — Dockerisation SANTEA

## Décisions validées

- Orchestrer l’architecture locale avec Docker Compose : frontend, sept services Java, Eureka, Keycloak, MongoDB, MariaDB, MySQL, PostgreSQL et RabbitMQ.
- Utiliser des volumes Docker neufs; ne pas copier les bases locales existantes ni les CSV.
- Utiliser un Dockerfile par microservice Java, un Dockerfile frontend et des images officielles pour les dépendances.
- Garder les secrets locaux hors Git; fournir un `.env.example`.
- Les applications se joignent par les noms DNS Compose. Le frontend utilise un proxy `/api` vers la Gateway.
- Préserver les processus locaux déjà lancés en publiant les ports Docker sur des ports hôtes distincts quand nécessaire.

## Inventaire vérifié

- Services Java : `eureka-server` (8761), `api-gateway` (8089), `user-service` (8087), `nutrition-service` (8084), `analyse-service` (8085), `servicesantequotidienne` (8081), `Projet` / `appointment-service` (8086).
- Dépendances : MongoDB (`user_db`, `santea_appointment`), MariaDB (`analyses_db`), MySQL (`nutrition_db`), PostgreSQL (`santea`), RabbitMQ.
- Authentification frontend : realm Keycloak `santea`, client public `santea-angular`, URL navigateur `http://localhost:8180`.
- Java cible : 17 pour la plupart des modules, 21 pour Eureka et `Projet`; une image Java 21 peut exécuter tous les artefacts.
- Le frontend contient des URL API directes vers `localhost:8089`; elles doivent passer par le proxy Angular pour fonctionner depuis un conteneur.
- Le build Angular de production dépasse actuellement le budget de styles; l’image frontend prévue sert le mode développement.

## Avancement

- [x] Confirmer le périmètre et le choix de volumes neufs sans migration.
- [x] Relever les ports, versions Java, bases, routes et paramètres Keycloak.
- [x] Ajouter un Dockerfile par microservice, Compose, variables d’exemple et import du realm de développement.
- [x] Adapter le frontend au proxy local/Compose.
- [x] Valider la syntaxe Compose et vérifier que chaque service référence son Dockerfile.
- [x] Construire les images de tous les microservices et du frontend.
- [x] Créer `.env` local ignoré par Git, démarrer la stack et vérifier les endpoints.

## Vérifications

- `docker compose config --quiet` réussit avec des valeurs locales d’exemple.
- Les sept Dockerfiles backend et le Dockerfile frontend sont référencés par Compose et présents.
- `docker compose build` réussit pour les sept microservices et le frontend.
- Le build Angular de développement réussit.
- Les six microservices sont enregistrés dans Eureka; frontend, Keycloak et Gateway répondent en HTTP.
- Les bases et RabbitMQ sont saines. L’initialisation RabbitMQ a nécessité un second démarrage pour corriger les permissions du cookie Erlang sur son volume.
- Un compte Patient a été activé dans le realm `santea`; le mot de passe temporaire est remis à l’utilisateur et n’est pas enregistré dans le dépôt.
- Le profil Patient correspondant au compte Keycloak est présent dans MongoDB `user_db`; le claim e-mail du jeton frontend correspond au profil.
- Vérification bout en bout de `GET /api/users/me` réussie : HTTP 200 sur `user-service` et via la Gateway. L’accès direct par mot de passe a été activé temporairement pour le test puis désactivé; le compte conserve un mot de passe temporaire à changer à la connexion.
- Le 403 sur la création du suivi quotidien était causé par le CORS de la Gateway, qui autorisait `localhost:4200` mais pas le frontend Docker `localhost:4201`; les deux origines sont maintenant permises.
- L’intercepteur Angular récupère désormais le jeton Keycloak via `AuthService` au lieu d’un `localStorage` qui n’était pas utilisé, et ne transmet le jeton qu’aux URL `/api/`.
- Après reconstruction, le préflight CORS depuis `localhost:4201` répond HTTP 200 avec l’origine autorisée; un POST de vérification avec un identifiant utilisateur inexistant atteint le service et échoue à sa validation, sans créer de journée.
- Le formulaire rendez-vous affiche maintenant aussi le champ `erreur` renvoyé par le backend pour rendre lisible la raison d’un HTTP 400 métier.
- Après actualisation, l’utilisateur a confirmé que l’enregistrement du suivi santé et la création du rendez-vous fonctionnent.
- Le formulaire de suivi quotidien utilise maintenant des listes obligatoires pour l’activité physique, le stress, l’humeur et l’alimentation; les anciennes valeurs personnalisées restent disponibles lors de la modification d’un suivi existant.
- Le formulaire et l’historique affichent les unités d’hydratation et de sommeil : eau en litres (L), durée du sommeil en heures (h).
- L’attribut entier nullable `step` (nombre de pas) est ajouté à l’entité de suivi quotidien, au DTO et au formulaire frontend; `ddl-auto: update` ajoute la colonne nullable existante sans effacer les journées.
- La page patient « Mes symptômes » charge le catalogue depuis `/api/symptomes` et l’historique personnel depuis `/api/symptomes-quotidiens/utilisateur/{userId}`. Le formulaire permet de choisir un symptôme en liste déroulante, préciser date/intensité, puis modifier ou supprimer une déclaration; le backend réutilise ou crée la journée de santé liée à cette date après vérification du patient.
- Les données de symptômes se trouvaient dans PostgreSQL local (port 5432), tandis que le frontend Docker utilisait PostgreSQL Compose (port 5433). Après correction d’une conversion qui avait fusionné les lignes, les 16 symptômes du catalogue sont copiés séparément dans Docker; l’identifiant de la ligne initiale a été conservé et aucune donnée patient n’a été transférée.
- La page patient Nutrition dispose d’une recherche Spoonacular avec suggestions et résultats après 350 ms sans frappe, images, nutrition et détails (description, ingrédients, préparation). Le Nutrition Service effectue les appels; la clé est transmise par `SPOONACULAR_API_KEY` depuis `.env` ignoré par Git. La recherche et les détails ont été vérifiés en direct dans Docker.
- Le formulaire Nutrition charge les nutritionnistes actifs depuis `GET /api/users/nutritionnistes`, triés par nom via le User Service, et affiche leurs prénoms/noms dans une liste; seul l’identifiant sélectionné est envoyé au backend.
- Le build Angular de développement passe et les images Docker du frontend et du service santé ont été reconstruites. Le build de production reste bloqué par le budget SCSS préexistant de `nutritionist/consultations`; la suite Angular ciblée reste bloquée par l’import `Dashboard` absent dans `doctor/dashboard.spec.ts`.
- Le bouton « Importer vos données depuis Google Health » reste désactivé. L’utilisateur demande désormais un import réel, mais n’a fourni qu’un texte générique de bonnes pratiques, pas la documentation d’une API; identifier la source et le flux d’autorisation avant toute intégration. Un secret client OAuth a été partagé dans la conversation : demander sa rotation et ne pas le stocker.
- Le build Angular de développement et le contrôle TypeScript isolé de l’intercepteur passent. `npm test` reste bloqué par une erreur préexistante dans `doctor/dashboard.spec.ts` (import d’un export `Dashboard` absent).
- Le build Angular de production échoue sur les budgets SCSS préexistants; le conteneur frontend utilise donc `ng serve` en mode développement.

## Utilisation locale

1. Copier `.env.example` vers `.env`, puis remplacer chaque valeur `replace-with-a-local-password` par un mot de passe local.
2. Depuis la racine du dépôt, démarrer toute l’architecture :

   ```powershell
   docker compose up --build -d
   ```

3. Vérifier les conteneurs et journaux :

   ```powershell
   docker compose ps
   docker compose logs -f
   ```

4. Ouvrir le frontend sur `http://localhost:4201`, Keycloak sur `http://localhost:8180` et Eureka sur `http://localhost:8762`.
   L’interface de gestion RabbitMQ est sur `http://localhost:15673`.
5. Arrêter les conteneurs en conservant les volumes :

   ```powershell
   docker compose down
   ```

Les services Docker utilisent des ports hôtes alternatifs pour ne pas arrêter ou remplacer les services locaux existants. Les bases Docker commencent vides; les données locales et CSV ne sont pas importés.