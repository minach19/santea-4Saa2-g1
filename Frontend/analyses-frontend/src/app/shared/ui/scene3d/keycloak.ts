/**
 * L'ADN de la page de connexion, pour les pages Keycloak (connexion, inscription…).
 * Après un changement de l'objet, reconstruire le fichier du thème depuis ce projet :
 * npx esbuild src/app/shared/ui/scene3d/keycloak.ts --bundle --minify --format=iife --target=es2020 --outfile=../../backend/tools/keycloak-theme/santea/login/resources/js/adn.js
 */
import { Scene } from './scene';

function mount(): void {
  const host = document.querySelector('.side .helix');
  if (!host) return;
  const scene = new Scene();
  if (!scene.supported) return;
  host.append(scene.canvas);
  scene.show('connexion');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
else mount();
