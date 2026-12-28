#!/usr/bin/env bash
# Lance une commande, et la relance si elle echoue (3 essais) : un telechargement rate ne doit pas arreter la chaine.
# Si le dernier essai echoue, le script echoue aussi et ses lignes d'erreur s'affichent sur la page du passage GitHub.
# A reserver aux telechargements et aux constructions : un test qui echoue ne doit pas etre rejoue.
# Sur GitHub, apres un echec, Maven passe par un site de secours : Maven Central refuse parfois les machines
# de GitHub quand elles demandent trop de fichiers (erreur 429).
# Usage : reessayer.sh commande arguments...
set -u -o pipefail
journal=$(mktemp)
dossier=$(cd "$(dirname "$0")" && pwd)

passer_au_secours() {
  [ "${GITHUB_ACTIONS:-}" = true ] || return 0   # jamais sur nos PC ni dans Jenkins
  case "$*" in
    mvn\ *)
      mkdir -p ~/.m2 && cp "$dossier/maven-miroir.xml" ~/.m2/settings.xml ;;
    docker\ compose*\ build\ *)
      # Les Dockerfile gardent la meme image Maven : on ajoute seulement le site de secours a la copie de cette machine
      docker build -t maven:3.9-eclipse-temurin-17 -f - "$dossier" <<'FIN'
FROM maven:3.9-eclipse-temurin-17
COPY maven-miroir.xml /usr/share/maven/conf/settings.xml
FIN
      ;;
  esac
}

for essai in 1 2 3; do
  "$@" 2>&1 | tee "$journal" && exit 0
  echo "Essai $essai sur 3 en echec : $*"
  if [ "$essai" -lt 3 ]; then
    [ "$essai" = 1 ] && passer_au_secours "$@"
    sleep "${PAUSE:-20}"
  fi
done
grep -E "ERROR|error:" "$journal" | head -8 | cut -c1-400 | sed 's/^/::error::/'
exit 1
