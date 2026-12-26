# Miku, l'assistante du site
Elle explique ses analyses au patient connecté, par écrit et à voix haute (français et tunisien).
Son code est chiffré (`miku.bin`) : il faut un code secret pour la lancer.

## Lancer
Il faut Node 22 ou plus, avec Keycloak, user-service, analyse-service et le site déjà lancés.

1. Copier `env.exemple` vers `.env`.
2. `MIKU_CODE` : le code secret, à demander à Wissem.
3. `GEMINI_API_KEY` : **votre propre** clé Gemini (gratuite : https://aistudio.google.com/apikey).
4. Dans ce dossier : `powershell -ExecutionPolicy Bypass -File demarrer.ps1`
5. Ouvrir http://localhost:4200, se connecter avec un compte **patient** et cliquer sur « Miku ».

Sans clé Gemini, Miku répond par écrit avec ses règles, sans IA ni voix. Le fichier `.env` reste sur votre PC : ne l'envoyez jamais sur GitHub.

## Crédits
Visage : MediaPipe (Apache-2.0). Rendu dérivé de l'assistant de FatihMakes (https://github.com/FatihMakes), CC BY-NC 4.0, modifié : usage non commercial, auteur à citer.
