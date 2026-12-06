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
- [ ] Démarrer et vérifier la stack après configuration de `.env`.

## Vérifications

- `docker compose config --quiet` réussit avec des valeurs locales d’exemple.
- Les sept Dockerfiles backend et le Dockerfile frontend sont référencés par Compose et présents.
- `docker compose build` réussit pour les sept microservices et le frontend.
- Le build Angular de développement réussit.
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