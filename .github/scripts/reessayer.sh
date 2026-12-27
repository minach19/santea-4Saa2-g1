#!/usr/bin/env bash
# Lance une commande, et la relance si elle echoue (3 essais) : un telechargement rate ne doit pas arreter la chaine.
# Si le dernier essai echoue, le script echoue aussi et ses lignes d'erreur s'affichent sur la page du passage GitHub.
# A reserver aux telechargements et aux constructions : un test qui echoue ne doit pas etre rejoue.
# Usage : reessayer.sh commande arguments...
set -u -o pipefail
journal=$(mktemp)
for essai in 1 2 3; do
  "$@" 2>&1 | tee "$journal" && exit 0
  echo "Essai $essai sur 3 en echec : $*"
  [ "$essai" -lt 3 ] && sleep "${PAUSE:-20}"
done
grep -E "ERROR|error:" "$journal" | head -8 | cut -c1-400 | sed 's/^/::error::/'
exit 1
