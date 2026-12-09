-- =====================================================================
-- EcoRAEE Cloud - 08_indices.sql
-- Índices secundarios (RF-BD-06). PostgreSQL no indexa las claves foráneas
-- por sí solo: sin estos índices, las consultas por dispositivo, centro o
-- estado recorren la tabla completa. La medición antes/después está en
-- database/optimizacion/comparacion_planes.sql (CP-06). Script repetible.
-- =====================================================================

-- Trazabilidad de un equipo: historial ordenado por fecha (GET /dispositivos/{id}/trazabilidad,
-- vista v_historial_detallado). Compuesto: filtra por dispositivo y entrega ya ordenado.
CREATE INDEX IF NOT EXISTS ix_historial_dispositivo_fecha
    ON historial_estado (dispositivo_id, cambiado_en);

-- Inventario por centro (v_inventario_centro, transferencias por centro de origen).
CREATE INDEX IF NOT EXISTS ix_dispositivo_centro_estado
    ON dispositivo (centro_actual_id, estado_id);

-- Filtro por estado en GET /dispositivos?estado=... e indicadores por estado.
CREATE INDEX IF NOT EXISTS ix_dispositivo_estado
    ON dispositivo (estado_id);

-- Equipos de un lote (recepción del lote completo).
CREATE INDEX IF NOT EXISTS ix_dispositivo_lote
    ON dispositivo (lote_id);

-- Evidencias de un equipo o de una transferencia (índices parciales: cada evidencia usa uno de los dos).
CREATE INDEX IF NOT EXISTS ix_evidencia_dispositivo
    ON evidencia (dispositivo_id) WHERE dispositivo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_evidencia_transferencia
    ON evidencia (transferencia_id) WHERE transferencia_id IS NOT NULL;

-- Evaluaciones técnicas de un equipo.
CREATE INDEX IF NOT EXISTS ix_evaluacion_dispositivo
    ON evaluacion_tecnica (dispositivo_id);

-- Transferencias en las que participó un equipo (la PK empieza por transferencia_id y no sirve para esto).
CREATE INDEX IF NOT EXISTS ix_transferencia_detalle_dispositivo
    ON transferencia_detalle (dispositivo_id);

-- Auditoría de un registro concreto: es la tabla que más crece (un registro por cada cambio).
CREATE INDEX IF NOT EXISTS ix_auditoria_registro
    ON auditoria (tabla, registro_id, ocurrido_en);

-- Último cálculo de flujo por escenario (v_ultimo_flujo_escenario usa DISTINCT ON con este orden).
CREATE INDEX IF NOT EXISTS ix_resultado_flujo_escenario_fecha
    ON resultado_flujo (escenario_id, ejecutado_en DESC, id DESC);

ANALYZE dispositivo, historial_estado, evidencia, evaluacion_tecnica, transferencia_detalle, auditoria, resultado_flujo;
