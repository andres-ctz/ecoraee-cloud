-- =====================================================================
-- EcoRAEE Cloud - 07_vistas.sql
-- Vistas de consulta (RF-BD-04): joins, agregaciones, subconsultas y
-- funciones de ventana sobre el esquema de 01_ddl.sql. Script repetible.
-- Aplicar en una base ya creada:
--   docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/07_vistas.sql
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Trazabilidad de cada dispositivo en una sola fila (joins con catálogos)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_trazabilidad_dispositivo AS
SELECT d.id,
       d.codigo_unico,
       d.numero_serie,
       cat.nombre                AS categoria,
       m.nombre                  AS marca,
       d.modelo,
       d.peso_kg,
       e.codigo                  AS estado,
       e.nombre                  AS estado_nombre,
       e.es_final,
       cl.codigo                 AS clasificacion,
       cl.es_asignable_beneficiario,
       l.codigo                  AS lote,
       og.nombre                 AS organizacion_generadora,
       c.nombre                  AS centro_actual,
       tc.codigo                 AS tipo_centro_actual,
       ct.tipo_destino,
       cd.nombre                 AS centro_destino_final,
       ct.fecha_confirmacion,
       (ct.dispositivo_id IS NOT NULL) AS trazabilidad_cerrada,
       d.creado_en
FROM dispositivo d
JOIN categoria_dispositivo cat ON cat.id = d.categoria_id
JOIN marca m                   ON m.id   = d.marca_id
JOIN estado e                  ON e.id   = d.estado_id
JOIN organizacion og           ON og.id  = d.organizacion_generadora_id
LEFT JOIN clasificacion cl     ON cl.id  = d.clasificacion_id
LEFT JOIN lote l               ON l.id   = d.lote_id
LEFT JOIN centro c             ON c.id   = d.centro_actual_id
LEFT JOIN tipo_centro tc       ON tc.id  = c.tipo_centro_id
LEFT JOIN cierre_trazabilidad ct ON ct.dispositivo_id = d.id
LEFT JOIN centro cd            ON cd.id  = ct.centro_destino_id;

COMMENT ON VIEW v_trazabilidad_dispositivo IS
    'Dispositivo con catálogos, lote, centro actual y cierre de trazabilidad (RF-BD-04).';

-- ---------------------------------------------------------------------
-- 2. Inventario y carga por centro (agregación + LEFT JOIN para incluir centros vacíos)
--    Solo cuenta equipos abiertos (estado distinto de CERRADO). La usa GET /indicadores/detalle.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_inventario_centro AS
SELECT c.id,
       c.nombre                                   AS centro,
       tc.codigo                                  AS tipo,
       c.activo,
       c.capacidad_kg_periodo,
       COUNT(d.id)                                AS cantidad,
       COALESCE(SUM(d.peso_kg), 0)                AS peso_kg,
       CASE WHEN c.capacidad_kg_periodo > 0
            THEN ROUND(100 * COALESCE(SUM(d.peso_kg), 0) / c.capacidad_kg_periodo, 1)
       END                                        AS capacidad_utilizada_pct
FROM centro c
JOIN tipo_centro tc ON tc.id = c.tipo_centro_id
LEFT JOIN dispositivo d
       ON d.centro_actual_id = c.id
      AND d.estado_id <> (SELECT id FROM estado WHERE codigo = 'CERRADO')
GROUP BY c.id, c.nombre, tc.codigo, c.activo, c.capacidad_kg_periodo;

COMMENT ON VIEW v_inventario_centro IS
    'Equipos y peso abiertos por centro frente a su capacidad por periodo (RF-BD-04).';

-- ---------------------------------------------------------------------
-- 3. Historial con tiempo de permanencia en cada estado (función de ventana LAG)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_historial_detallado AS
SELECT h.id,
       h.dispositivo_id,
       ea.codigo                                   AS estado_anterior,
       en.codigo                                   AS estado_nuevo,
       u.nombre_completo                           AS usuario,
       h.cambiado_en,
       h.cambiado_en - LAG(h.cambiado_en) OVER w   AS tiempo_en_estado_anterior,
       ROW_NUMBER() OVER w                         AS paso,
       h.nota
FROM historial_estado h
LEFT JOIN estado ea ON ea.id = h.estado_anterior_id
JOIN estado en      ON en.id = h.estado_nuevo_id
JOIN usuario u      ON u.id  = h.usuario_id
WINDOW w AS (PARTITION BY h.dispositivo_id ORDER BY h.cambiado_en, h.id);

COMMENT ON VIEW v_historial_detallado IS
    'Cambios de estado por dispositivo con orden y tiempo transcurrido entre pasos (RF-BD-04).';

-- ---------------------------------------------------------------------
-- 4. Último cálculo de flujo máximo de cada escenario (DISTINCT ON)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ultimo_flujo_escenario AS
SELECT DISTINCT ON (r.escenario_id)
       r.escenario_id,
       s.nombre        AS escenario,
       s.unidad,
       r.id            AS resultado_id,
       r.algoritmo,
       r.flujo_maximo,
       r.ejecutado_en
FROM resultado_flujo r
JOIN escenario_red s ON s.id = r.escenario_id
ORDER BY r.escenario_id, r.ejecutado_en DESC, r.id DESC;

COMMENT ON VIEW v_ultimo_flujo_escenario IS
    'Resultado de flujo máximo más reciente por escenario de red (RF-BD-04).';

-- ---------------------------------------------------------------------
-- 5. Cuellos de botella: aristas del corte mínimo en el último cálculo (subconsulta sobre la vista 4)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_cuellos_botella AS
SELECT u.escenario,
       co.nombre       AS origen,
       cd.nombre       AS destino,
       a.capacidad,
       rfa.flujo,
       ROUND(100 * rfa.flujo / NULLIF(a.capacidad, 0), 1) AS uso_pct,
       u.flujo_maximo  AS flujo_maximo_escenario
FROM v_ultimo_flujo_escenario u
JOIN resultado_flujo_arista rfa ON rfa.resultado_id = u.resultado_id
JOIN arista_red a               ON a.id  = rfa.arista_id
JOIN centro co                  ON co.id = a.centro_origen_id
JOIN centro cd                  ON cd.id = a.centro_destino_id
WHERE rfa.en_corte_minimo;

COMMENT ON VIEW v_cuellos_botella IS
    'Aristas del corte mínimo del último cálculo de cada escenario; su capacidad suma el flujo máximo (RF-BD-04).';
