#!/usr/bin/env bash
# Verifie que l'application complete repond : le site, Keycloak et chaque service a travers la passerelle.
# Sans connexion, un service protege en bonne sante repond 401 ; un service absent donne 500, 503 ou 504.
# Usage : verifier-demarrage.sh [adresse de la passerelle] [duree maximale en secondes]
set -u
passerelle="${1:-http://localhost:8080}"
limite=$((SECONDS + ${2:-600}))

controles=(
  "200 http://localhost:4200/"
  "200 http://localhost:8180/realms/santea/.well-known/openid-configuration"
  "401 $passerelle/api/users"
  "401 $passerelle/api/users-equipe/1"
  "401 $passerelle/api/analyses"
  "401 $passerelle/api/rendezvous"
  "401 $passerelle/api/rendezvous-nutrition"
  "401 $passerelle/api/symptomes"
  "401 $passerelle/api/healix/status"
  "401 $passerelle/api/plans"
  "401 $passerelle/api/coaching/programmes"
  "401 $passerelle/api/v1/pharmacies"
  "200 $passerelle/api/produits"
)

while true; do
  restants=()
  for controle in "${controles[@]}"; do
    read -r attendu adresse <<< "$controle"
    recu=$(curl -s -m 10 -o /dev/null -w '%{http_code}' "$adresse")
    if [ "$recu" = "$attendu" ]; then echo "OK    $recu $adresse"; else restants+=("$controle"); echo "...   $recu $adresse (attendu $attendu)"; fi
  done
  [ ${#restants[@]} -eq 0 ] && { echo "Tout repond apres $SECONDS s."; exit 0; }
  [ $SECONDS -ge $limite ] && { echo "ECHEC : ${#restants[@]} adresse(s) sans la bonne reponse."; exit 1; }
  controles=("${restants[@]}")
  sleep 10
done
