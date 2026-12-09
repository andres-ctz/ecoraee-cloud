#!/usr/bin/env bash
# Control de concurrencia con dos sesiones reales en paralelo (RF-BD-07, aislamiento).
# Ejecutar desde la raíz del repositorio, con la base levantada:   bash database/tests/05_concurrencia.sh
# Crea dos equipos sintéticos de prueba (modelo CONC-...) que quedan en la base, como las pruebas de la API.
set -euo pipefail
PSQL=(docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
fallos=0
ok()    { echo "OK    $*"; }
falla() { echo "FALLÓ $*"; fallos=$((fallos + 1)); }

marca="CONC-$(date +%s)"
read -r D1 D2 U < <("${PSQL[@]}" -At -F' ' <<SQL
WITH o AS (SELECT organizacion_id AS org FROM usuario WHERE email = 'generador1@demo.local'),
     n AS (INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, modelo)
           SELECT 1, 1, org, 1, '$marca-' || g FROM o, generate_series(1, 2) g RETURNING id)
SELECT min(id), max(id), (SELECT id FROM usuario WHERE email = 'operador1@demo.local') FROM n;
SQL
)
echo "Equipos de prueba: $D1 y $D2 ($marca)"
echo

# ---------------------------------------------------------------------------------------------
echo "1) Bloqueo de fila: dos operadores registran la recolección del MISMO equipo a la vez"
"${PSQL[@]}" > "$TMP/a1" 2>&1 <<SQL &
BEGIN;
SELECT fn_cambiar_estado($D1, 'RECOLECTADO', $U, 'sesión A');
SELECT pg_sleep(3);          -- A mantiene el bloqueo (FOR UPDATE dentro de fn_cambiar_estado)
COMMIT;
SQL
sleep 1
inicio=$(date +%s.%N)
"${PSQL[@]}" > "$TMP/b1" 2>&1 <<SQL || true
SELECT fn_cambiar_estado($D1, 'RECOLECTADO', $U, 'sesión B');
SQL
espera=$(echo "$(date +%s.%N) - $inicio" | bc)
wait
cambios=$("${PSQL[@]}" -At -c "SELECT count(*) FROM historial_estado WHERE dispositivo_id = $D1")
echo "   B esperó ${espera:0:4} s a que A terminara y luego recibió: $(grep -o 'Transición no permitida.*' "$TMP/b1" || cat "$TMP/b1")"
if [ "$cambios" = "1" ] && grep -q "Transición no permitida" "$TMP/b1"; then
  ok "solo hay 1 cambio en el historial: B releyó el estado ya confirmado por A (no hay actualización perdida)"
else
  falla "se esperaba 1 cambio y el rechazo de B; hay $cambios"
fi
echo

# ---------------------------------------------------------------------------------------------
echo "2) lock_timeout: quien no puede esperar falla rápido en lugar de quedarse colgado"
"${PSQL[@]}" > "$TMP/a2" 2>&1 <<SQL &
BEGIN;
UPDATE dispositivo SET modelo = modelo WHERE id = $D2;
SELECT pg_sleep(3);
COMMIT;
SQL
sleep 1
inicio=$(date +%s.%N)
"${PSQL[@]}" > "$TMP/b2" 2>&1 <<SQL || true
SET lock_timeout = '1s';
UPDATE dispositivo SET peso_kg = 2 WHERE id = $D2;
SQL
espera=$(echo "$(date +%s.%N) - $inicio" | bc)
wait
if grep -q "lock timeout" "$TMP/b2"; then
  ok "B abortó tras ${espera:0:4} s con «canceling statement due to lock timeout» (SQLSTATE 55P03)"
else
  falla "se esperaba lock timeout: $(cat "$TMP/b2")"
fi
peso=$("${PSQL[@]}" -At -c "SELECT peso_kg FROM dispositivo WHERE id = $D2")
[ "$peso" = "1.00" ] && ok "el cambio de B no se aplicó (peso sigue en $peso)" || falla "el peso cambió a $peso"
echo

# ---------------------------------------------------------------------------------------------
echo "3) Interbloqueo: A bloquea $D1 y luego $D2; B bloquea $D2 y luego $D1"
"${PSQL[@]}" > "$TMP/a3" 2>&1 <<SQL &
BEGIN;
UPDATE dispositivo SET modelo = modelo || '·A' WHERE id = $D1;
SELECT pg_sleep(1);
UPDATE dispositivo SET modelo = modelo || '·A' WHERE id = $D2;
COMMIT;
SQL
"${PSQL[@]}" > "$TMP/b3" 2>&1 <<SQL &
BEGIN;
UPDATE dispositivo SET modelo = modelo || '·B' WHERE id = $D2;
SELECT pg_sleep(1);
UPDATE dispositivo SET modelo = modelo || '·B' WHERE id = $D1;
COMMIT;
SQL
wait || true
muertos=$(cat "$TMP/a3" "$TMP/b3" | grep -c "deadlock detected" || true)
modelos=$("${PSQL[@]}" -At -c "SELECT string_agg(modelo, ' | ' ORDER BY id) FROM dispositivo WHERE id IN ($D1, $D2)")
echo "   Resultado: $modelos"
if [ "$muertos" = "1" ]; then
  ganador=$(grep -L "deadlock detected" "$TMP/a3" "$TMP/b3" | xargs -n1 basename | tr -d '3' | tr 'ab' 'AB')
  ok "PostgreSQL detectó el ciclo (SQLSTATE 40P01), abortó una sesión y confirmó la otra ($ganador): los dos equipos tienen el mismo sufijo"
else
  falla "se esperaba exactamente un interbloqueo y hubo $muertos"
fi
echo

if [ "$fallos" -eq 0 ]; then echo "Concurrencia: todas las comprobaciones pasaron"; else echo "Concurrencia: $fallos comprobación(es) fallaron"; exit 1; fi
