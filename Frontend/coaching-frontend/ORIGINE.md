# Origine de ce frontend

Copie de départ pour l'interface du microservice Coaching Sportif (projet SANTÉA).

| Élément | Valeur |
|---|---|
| Dépôt | https://github.com/minach19/santea-4Saa2-g1 |
| Branche | `servicesantequotidienne` |
| Dossier | `frontend` |
| Commit | `10f8489d4c5de5c8d3cdbcdbda3757073c4bb94c` |
| Date de la copie | 30 novembre 2026 |

Le code d'origine est le travail de l'équipe du service Santé quotidienne ; la branche d'origine n'est pas modifiée.

À la date de la copie, les 20 fichiers sont identiques au commit ci-dessus.
Le dossier `.vscode` (réglages d'éditeur) n'a pas été copié.
Seul ce fichier `ORIGINE.md` avait alors été ajouté.

## Modifications depuis la copie

- 30 novembre 2026 : socle Coaching. Ajouts : `proxy.conf.json` et `src/app/coaching/`. Modifié : `angular.json` (déclaration du proxy).
- 30 novembre 2026 : pages des programmes sportifs. Ajouts : `src/coaching.css`, `src/app/coaching/coaching-shell.ts`, `coaching.labels.ts`, `shared/`, `programmes/`. Modifiés : `src/main.ts` (démarre sur l'interface Coaching), `src/app/app.routes.ts`, `src/app/app.config.ts` (défilement), `angular.json` (feuille de style). La page Santé quotidienne d'origine (`app.ts`, `app.html`, `app.css`, `api.service.ts`) est conservée sans modification, mais n'est plus affichée.
- 30 novembre 2026 : gestion des séances dans la page détail. Ajouts : `src/app/coaching/seances/`, `shared/validateurs.ts`, `shared/focus.ts`, `shared/dates.ts`. Aucun fichier d'origine supplémentaire modifié.
- 30 novembre 2026 : `README.md` remplacé par un README adapté à Coaching Sportif. Le README d'origine reste consultable dans le dépôt, au commit indiqué plus haut (`frontend/README.md`).
