#!/usr/bin/env bash
# Respaldo y simulacro de recuperación (RF-BD-07, RNF-02, RNF-04).
# Ejecutar desde la raíz del repositorio con la base levantada:
#   bash database/respaldo/respaldo_y_recuperacion.sh              # respaldo + simulacro (no toca la base demo)
#   bash database/respaldo/respaldo_y_recuperacion.sh --reinicio   # además prueba durabilidad reiniciando el contenedor
# El simulacro trabaja sobre una base aparte (ecoraee_simulacro) que se borra al final.
set -euo pipefail
DB=ecoraee
SIM=ecoraee_simulacro
psql_() { docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 -U ecoraee_admin "$@"; }
DIR=${SALIDA:-database/respaldo/salida}   # carpeta de los respaldos (ignorada por git)
mkdir -p "$DIR"
ARCHIVO="$DIR/${DB}_$(date +%Y%m%d_%H%M%S).dump"
fallos=0
ok()    { echo "OK    $*"; }
falla() { echo "FALLÓ $*"; fallos=$((fallos + 1)); }

# Conteo de filas de las 25 tablas, en orden, como texto comparable
conteos() {
  psql_ -d "$1" -At -F'=' -c "
    SELECT table_name, (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I', table_name), false, true, '')))[1]::text
      FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1"
}

echo "1) Garantías de durabilidad del motor"
psql_ -d "$DB" -At -c "SELECT '   ' || name || ' = ' || setting FROM pg_settings
                        WHERE name IN ('fsync', 'synchronous_commit', 'full_page_writes', 'wal_level') ORDER BY name"
echo "   Con fsync y synchronous_commit activos, un COMMIT confirmado ya está en el WAL en disco."
echo

echo "2) Respaldo lógico completo (pg_dump, formato custom comprimido)"
docker compose exec -T db pg_dump -U ecoraee_admin -Fc "$DB" > "$ARCHIVO"
ok "respaldo: $ARCHIVO ($(du -h "$ARCHIVO" | cut -f1))"
ORIGINAL=$(conteos "$DB")
echo "   $(echo "$ORIGINAL" | wc -l) tablas; filas totales: $(echo "$ORIGINAL" | awk -F= '{s+=$2} END {print s}')"
echo

echo "3) Simulacro: restaurar el respaldo en una base nueva ($SIM)"
psql_ -d postgres -c "DROP DATABASE IF EXISTS $SIM" -c "CREATE DATABASE $SIM"
docker compose exec -T db pg_restore -U ecoraee_admin --no-owner -d "$SIM" < "$ARCHIVO"
[ "$(conteos "$SIM")" = "$ORIGINAL" ] && ok "la base restaurada tiene las mismas filas en las 25 tablas" \
                                       || falla "los conteos no coinciden tras restaurar"
echo

echo "4) Falla simulada: se pierden los datos operativos del simulacro"
psql_ -d "$SIM" -c "TRUNCATE dispositivo, lote, transferencia, evidencia, auditoria RESTART IDENTITY CASCADE"
quedan=$(psql_ -d "$SIM" -At -c "SELECT count(*) FROM dispositivo")
[ "$quedan" = "0" ] && ok "pérdida simulada: dispositivo, historial, evidencias y transferencias vacías" || falla "no se vació"
echo

echo "5) Recuperación desde el respaldo"
docker compose exec -T db pg_restore -U ecoraee_admin --no-owner --clean --if-exists -d "$SIM" < "$ARCHIVO"
[ "$(conteos "$SIM")" = "$ORIGINAL" ] && ok "recuperado: los conteos vuelven a coincidir con la base original" \
                                       || falla "la recuperación no devolvió todas las filas"
psql_ -d "$SIM" -At -c "SELECT CASE WHEN count(*) = 0 THEN 'OK    integridad: ningún dispositivo con estado o lote inexistente'
                                     ELSE 'FALLÓ integridad tras restaurar' END
                          FROM dispositivo d LEFT JOIN estado e ON e.id = d.estado_id
                          LEFT JOIN lote l ON l.id = d.lote_id
                         WHERE e.id IS NULL OR (d.lote_id IS NOT NULL AND l.id IS NULL)"
psql_ -d postgres -c "DROP DATABASE $SIM"
ok "base de simulacro eliminada; la base $DB no se tocó"
echo

if [ "${1:-}" = "--reinicio" ]; then
  echo "6) Durabilidad: un COMMIT sobrevive al reinicio del servidor"
  marca="durabilidad-$(date +%s)"
  psql_ -d "$DB" -c "CREATE TABLE IF NOT EXISTS prueba_durabilidad (marca text, en timestamptz DEFAULT now())" \
                 -c "INSERT INTO prueba_durabilidad (marca) VALUES ('$marca')"
  docker compose restart db > /dev/null
  until docker compose exec -T db pg_isready -U ecoraee_admin -d "$DB" > /dev/null 2>&1; do sleep 1; done
  hay=$(psql_ -d "$DB" -At -c "SELECT count(*) FROM prueba_durabilidad WHERE marca = '$marca'")
  [ "$hay" = "1" ] && ok "la fila confirmada sigue tras reiniciar el contenedor" || falla "la fila no sobrevivió"
  psql_ -d "$DB" -c "DROP TABLE prueba_durabilidad"
  echo
fi

if [ "$fallos" -eq 0 ]; then echo "Respaldo y recuperación: todas las comprobaciones pasaron"; else echo "$fallos fallo(s)"; exit 1; fi
