-- =====================================================================
-- EcoRAEE Cloud - Comparación de planes antes/después de índices (RF-BD-06, CP-06)
--
-- Todo corre en UNA transacción que se revierte al final: la base demo no cambia.
--   1. Quita los índices de 08_indices.sql que usan las tres consultas medidas.
--   2. Carga volumen sintético (100 000 equipos, 500 000 cambios de estado y su auditoría).
--   3. Mide cada consulta SIN índice: plan (EXPLAIN ANALYZE), bloques leídos y tiempo.
--   4. Crea los índices, actualiza estadísticas y vuelve a medir.
--   5. Muestra la tabla comparativa y los planes completos de la consulta 1.
--
-- Uso (desde la raíz del repositorio):
--   docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/optimizacion/comparacion_planes.sql
-- Nota: DROP INDEX bloquea las tablas mientras dura la transacción (unos segundos);
-- correrlo con la API sin tráfico.
-- =====================================================================
\set ON_ERROR_STOP on
\timing off
\pset footer off
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Sin índices
-- ---------------------------------------------------------------------
DROP INDEX IF EXISTS ix_historial_dispositivo_fecha;
DROP INDEX IF EXISTS ix_dispositivo_centro_estado;
DROP INDEX IF EXISTS ix_dispositivo_estado;
DROP INDEX IF EXISTS ix_auditoria_registro;

-- ---------------------------------------------------------------------
-- 2. Volumen sintético (datos de prueba, se revierten)
-- ---------------------------------------------------------------------
SELECT max(id) AS ultimo_id_previo FROM dispositivo \gset

INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, estado_id, centro_actual_id)
SELECT (SELECT min(id) FROM categoria_dispositivo) + (g % (SELECT count(*) FROM categoria_dispositivo))::int,
       (SELECT min(id) FROM marca) + (g % (SELECT count(*) FROM marca))::int,
       (SELECT min(id) FROM organizacion WHERE tipo = 'GENERADOR'),
       round((1 + random() * 20)::numeric, 2),
       (SELECT array_agg(id ORDER BY id) FROM estado)[1 + g % (SELECT count(*) FROM estado)::int],
       (SELECT array_agg(id ORDER BY id) FROM centro)[1 + (g / 7) % (SELECT count(*) FROM centro)::int]
FROM generate_series(1, 100000) AS g;

INSERT INTO historial_estado (dispositivo_id, estado_anterior_id, estado_nuevo_id, usuario_id, cambiado_en, nota)
SELECT d.id,
       CASE WHEN p > 1 THEN (SELECT min(id) FROM estado) + p - 2 END,
       (SELECT min(id) FROM estado) + p - 1,
       (SELECT min(id) FROM usuario),
       now() - make_interval(days => 6 - p, secs => d.id % 86400),
       'Carga sintética CP-06'
FROM dispositivo d
CROSS JOIN generate_series(1, 5) AS p
WHERE d.id > :ultimo_id_previo;

ANALYZE dispositivo;
ANALYZE historial_estado;
ANALYZE auditoria;

SELECT (SELECT count(*) FROM dispositivo)      AS dispositivos,
       (SELECT count(*) FROM historial_estado) AS cambios_de_estado,
       (SELECT count(*) FROM auditoria)        AS registros_auditoria;

-- Valores concretos que usan las consultas (un equipo, un centro y un estado reales del volumen)
SELECT max(id) AS equipo FROM dispositivo \gset
SELECT centro_actual_id AS centro, estado_id AS estado FROM dispositivo WHERE id = :equipo \gset

-- ---------------------------------------------------------------------
-- Medición: corre EXPLAIN (ANALYZE, BUFFERS) 7 veces y guarda la mediana del tiempo,
-- el nodo de lectura del plan, su costo estimado y los bloques leídos.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE medicion (
    consulta TEXT, fase TEXT, nodo_lectura TEXT, costo_estimado NUMERIC, bloques BIGINT, ms_mediana NUMERIC
) ON COMMIT DROP;

CREATE FUNCTION pg_temp.medir(p_consulta TEXT, p_fase TEXT, p_sql TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
    plan JSONB; nodo JSONB; tiempos NUMERIC[] := '{}';
BEGIN
    FOR i IN 1..7 LOOP
        EXECUTE 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' || p_sql INTO plan;
        tiempos := tiempos || (plan->0->>'Execution Time')::NUMERIC;
    END LOOP;
    -- Baja por el árbol hasta el nodo que lee la tabla (Seq Scan, Index Scan, Bitmap...)
    nodo := plan->0->'Plan';
    WHILE nodo ? 'Plans' LOOP nodo := nodo->'Plans'->0; END LOOP;
    INSERT INTO medicion VALUES (
        p_consulta, p_fase, nodo->>'Node Type',
        (plan->0->'Plan'->>'Total Cost')::NUMERIC,
        (plan->0->'Plan'->>'Shared Hit Blocks')::BIGINT + (plan->0->'Plan'->>'Shared Read Blocks')::BIGINT,
        (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY t) FROM unnest(tiempos) t)::NUMERIC);
END $$;

-- Las tres consultas medidas (las mismas que usa el sistema)
CREATE TEMP TABLE consulta (orden INT, nombre TEXT, sql TEXT) ON COMMIT DROP;
INSERT INTO consulta VALUES
 (1, 'Q1 Historial de un equipo',
  format('SELECT * FROM historial_estado WHERE dispositivo_id = %s ORDER BY cambiado_en', :equipo)),
 (2, 'Q2 Inventario de un centro por estado',
  format('SELECT count(*), sum(peso_kg) FROM dispositivo WHERE centro_actual_id = %s AND estado_id = %s', :centro, :estado)),
 (3, 'Q3 Auditoría de un registro',
  format('SELECT * FROM auditoria WHERE tabla = %L AND registro_id = %L ORDER BY ocurrido_en', 'dispositivo', :equipo::text));

-- ---------------------------------------------------------------------
-- 3. Antes
-- ---------------------------------------------------------------------
DO $$ BEGIN PERFORM pg_temp.medir(nombre, '1 antes', sql) FROM consulta ORDER BY orden; END $$;

\echo
\echo '=== Q1 SIN índice (plan completo) ==='
SELECT sql AS q1 FROM consulta WHERE orden = 1 \gset
EXPLAIN (ANALYZE, BUFFERS, COSTS) :q1;

-- ---------------------------------------------------------------------
-- 4. Después: los mismos índices de 08_indices.sql
-- ---------------------------------------------------------------------
CREATE INDEX ix_historial_dispositivo_fecha ON historial_estado (dispositivo_id, cambiado_en);
CREATE INDEX ix_dispositivo_centro_estado   ON dispositivo (centro_actual_id, estado_id);
CREATE INDEX ix_dispositivo_estado          ON dispositivo (estado_id);
CREATE INDEX ix_auditoria_registro          ON auditoria (tabla, registro_id, ocurrido_en);
ANALYZE dispositivo;
ANALYZE historial_estado;
ANALYZE auditoria;

DO $$ BEGIN PERFORM pg_temp.medir(nombre, '2 después', sql) FROM consulta ORDER BY orden; END $$;

\echo
\echo '=== Q1 CON índice (plan completo) ==='
EXPLAIN (ANALYZE, BUFFERS, COSTS) :q1;

-- ---------------------------------------------------------------------
-- 5. Comparación
-- ---------------------------------------------------------------------
\echo
\echo '=== Comparación antes / después (mediana de 7 ejecuciones) ==='
SELECT a.consulta,
       a.nodo_lectura                                  AS plan_antes,
       d.nodo_lectura                                  AS plan_despues,
       round(a.costo_estimado, 1)                      AS costo_antes,
       round(d.costo_estimado, 1)                      AS costo_despues,
       a.bloques                                       AS bloques_antes,
       d.bloques                                       AS bloques_despues,
       round(a.ms_mediana, 3)                          AS ms_antes,
       round(d.ms_mediana, 3)                          AS ms_despues,
       round(a.ms_mediana / NULLIF(d.ms_mediana, 0), 1) AS veces_mas_rapida
FROM medicion a
JOIN medicion d ON d.consulta = a.consulta AND d.fase = '2 después'
WHERE a.fase = '1 antes'
ORDER BY a.consulta;

ROLLBACK;
\echo 'Transacción revertida: la base demo quedó como estaba.'
