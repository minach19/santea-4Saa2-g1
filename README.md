# SANTÉA : lancer le projet sur votre PC

| Dossier | Contenu |
|---|---|
| `Backend` | services Spring Boot, Config Server, Docker |
| `Frontend/analyses-frontend` | site Angular |
| `Miku` | assistante du site |

Aucun mot de passe ni clé n'est dans ce dépôt : chacun crée les siens sur son PC.

## 1. Bases et RabbitMQ
MariaDB ou MySQL (3306), PostgreSQL (5432, base `santea`), MongoDB (27017) et RabbitMQ (5672, `guest`).
Le mot de passe PostgreSQL se donne à sante-quotidienne-service avec la variable `DB_PASSWORD`.

## 2. Keycloak (connexion)
```powershell
powershell -ExecutionPolicy Bypass -File Backend\tools\keycloak-equipe.ps1
```
La première fois, le script télécharge et prépare Keycloak. Gardez la fenêtre ouverte.

## 3. Services
Dans IntelliJ, avec Java 17 : `eureka-server`, puis `config-server`, `user-service`, `analyse-service`, `api-gateway` et les autres.

## 4. Comptes de démonstration
Une fois Keycloak et user-service lancés :
```powershell
node Backend\tools\seed-demo-users.mjs
```
Les identifiants sont écrits dans `Backend/demo-accounts.txt`, sur votre PC seulement.

## 5. Site
```powershell
cd Frontend\analyses-frontend
npm install
npm start
```
Puis http://localhost:4200

## 6. Miku
Voir `Miku/README.md` : il faut le code secret (à demander à Wissem) et votre propre clé Gemini.

## Avec Docker
Copier `Backend/.env.example` vers `Backend/.env`, remplacer les valeurs, puis dans `Backend` : `docker compose up -d --build`.
Keycloak est alors inclus ; Miku se lance à part.
