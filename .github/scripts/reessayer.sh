#!/usr/bin/env bash
# Lance une commande, et la relance si elle echoue (3 essais) : un telechargement rate ne doit pas arreter la chaine.
# Si le dernier essai echoue, le script echoue aussi et ses lignes d'erreur s'affichent sur la page du passage GitHub.
# A reserver aux telechargements et aux constructions : un test qui echoue ne doit pas etre rejoue.
# Sur GitHub seulement (jamais sur nos PC ni dans Jenkins) :
#   - Maven passe des le premier essai par la copie de Maven Central tenue par Google, car Maven Central refuse
#     souvent les machines de GitHub (erreur 429). Si un essai echoue, le suivant change de site.
#   - un essai bloque est arrete apres DUREE_MAX, puis relance.
# Usage : reessayer.sh commande arguments...
set -u -o pipefail
journal=$(mktemp)
dossier=$(cd "$(dirname "$0")" && pwd)
image_maven=maven:3.9-eclipse-temurin-17
limite=()
[ "${GITHUB_ACTIONS:-}" = true ] && limite=(timeout -k 15 "${DUREE_MAX:-6m}")

# choisir_site google|central commande arguments...
choisir_site() {
  [ "${GITHUB_ACTIONS:-}" = true ] || return 0
  local site=$1; shift
  case "$*" in
    mvn\ *)
      if [ "$site" = google ]; then mkdir -p ~/.m2 && cp "$dossier/maven-miroir.xml" ~/.m2/settings.xml
      else rm -f ~/.m2/settings.xml; fi ;;
    docker\ compose*\ build\ frontend) return 0 ;;   # le site n'utilise pas Maven
    docker\ compose*\ build\ *)
      # Les Dockerfile ne changent pas : on ajoute seulement le miroir a la copie de l'image Maven de cette machine
      if [ "$site" = google ]; then
        "${limite[@]}" docker build -t "$image_maven" -f - "$dossier" <<FIN
FROM $image_maven
COPY maven-miroir.xml /usr/share/maven/conf/settings.xml
FIN
      else docker rmi -f "$image_maven"; fi ;;
    *) return 0 ;;
  esac || echo "Le choix du site Maven ($site) a echoue : on continue avec le reglage present."
}

for essai in 1 2 3; do
  if [ "$essai" = 2 ]; then choisir_site central "$@"; else choisir_site google "$@"; fi
  ${limite[@]+"${limite[@]}"} "$@" 2>&1 | tee "$journal"
  code=${PIPESTATUS[0]}
  [ "$code" = 0 ] && exit 0
  raison="code $code"
  if [ ${#limite[@]} -gt 0 ] && { [ "$code" = 124 ] || [ "$code" = 137 ]; }; then raison="bloque, arrete apres ${DUREE_MAX:-6m}"; fi
  echo "Essai $essai sur 3 en echec ($raison) : $*"
  [ "$essai" -lt 3 ] && sleep "${PAUSE:-20}"
done
echo "::error::3 essais en echec, le dernier : $raison"
grep -E "ERROR|error:" "$journal" | head -8 | cut -c1-400 | sed 's/^/::error::/'
exit 1
