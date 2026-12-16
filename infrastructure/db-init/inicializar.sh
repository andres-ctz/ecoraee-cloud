#!/bin/sh
# Carga el esquema, las reglas y los datos demo en una base vacía de RDS.
# Es seguro repetirlo: si la tabla "usuario" ya existe, no vuelve a cargar nada.
set -eu
export PGSSLMODE="${PGSSLMODE:-require}"   # RDS (PostgreSQL 16) exige conexión cifrada

echo "Conectando a ${PGHOST}:${PGPORT:-5432}/${PGDATABASE} ..."
until pg_isready -q; do echo "  la base aún no responde, reintento en 5 s"; sleep 5; done

if [ "$(psql -tAc "SELECT to_regclass('public.usuario') IS NOT NULL")" = "t" ]; then
  echo "La base ya tiene el esquema de EcoRAEE: no se repite la carga."
  exit 0
fi

for archivo in /sql/*.sql; do
  echo "-> $(basename "$archivo")"
  psql -v ON_ERROR_STOP=1 -q -f "$archivo"
done
echo "Base inicializada: $(psql -tAc 'SELECT count(*) FROM usuario') usuarios, $(psql -tAc 'SELECT count(*) FROM dispositivo') dispositivos."
