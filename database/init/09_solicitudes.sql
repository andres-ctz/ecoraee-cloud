-- =====================================================================
-- EcoRAEE Cloud - 09_solicitudes.sql
-- Solicitudes de recolección o entrega de un lote (caso de uso 6.2 del proyecto:
-- "un generador ... solicita su recolección o informa su entrega en un centro").
-- Regla complementaria RN-09 (propia del proyecto, se suma a RN-01..RN-08):
--   a) la solicitud apunta a un centro de ACOPIO activo y a un lote todavía no recibido;
--   b) un lote tiene a lo sumo una solicitud activa (PENDIENTE o PROGRAMADA);
--   c) estados: PENDIENTE -> PROGRAMADA | RECIBIDA | CANCELADA;
--               PROGRAMADA -> PROGRAMADA (reprogramar) | RECIBIDA | CANCELADA;
--               RECIBIDA y CANCELADA son finales;
--   d) PROGRAMADA exige fecha programada, no anterior a la creación de la solicitud.
-- Script repetible.
-- =====================================================================

ALTER TABLE solicitud_recoleccion ADD COLUMN IF NOT EXISTS fecha_programada TIMESTAMPTZ;
ALTER TABLE solicitud_recoleccion ADD COLUMN IF NOT EXISTS actualizada_en  TIMESTAMPTZ;

-- RN-09 b) una sola solicitud activa por lote
CREATE UNIQUE INDEX IF NOT EXISTS uq_solicitud_activa_por_lote
    ON solicitud_recoleccion (lote_id) WHERE estado IN ('PENDIENTE', 'PROGRAMADA');
-- Bandeja del operador: solicitudes por estado y fecha
CREATE INDEX IF NOT EXISTS ix_solicitud_estado_fecha
    ON solicitud_recoleccion (estado, creada_en);

-- RN-09 a) al crear
CREATE OR REPLACE FUNCTION trg_solicitud_al_crear() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM centro c JOIN tipo_centro t ON t.id = c.tipo_centro_id
                    WHERE c.id = NEW.centro_destino_id AND c.activo AND t.codigo = 'ACOPIO') THEN
        RAISE EXCEPTION 'RN-09: la solicitud debe dirigirse a un centro de acopio activo';
    END IF;
    IF EXISTS (SELECT 1 FROM recepcion WHERE lote_id = NEW.lote_id) THEN
        RAISE EXCEPTION 'RN-09: el lote ya fue recibido en un centro';
    END IF;
    IF EXISTS (SELECT 1 FROM solicitud_recoleccion
                WHERE lote_id = NEW.lote_id AND estado IN ('PENDIENTE', 'PROGRAMADA')) THEN
        RAISE EXCEPTION 'RN-09: el lote ya tiene una solicitud activa';
    END IF;
    IF NEW.estado <> 'PENDIENTE' THEN
        RAISE EXCEPTION 'RN-09: una solicitud nueva empieza en PENDIENTE';
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS solicitud_al_crear ON solicitud_recoleccion;
CREATE TRIGGER solicitud_al_crear BEFORE INSERT ON solicitud_recoleccion
    FOR EACH ROW EXECUTE FUNCTION trg_solicitud_al_crear();

-- RN-09 c) y d) al cambiar de estado
CREATE OR REPLACE FUNCTION trg_solicitud_estado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.estado IN ('RECIBIDA', 'CANCELADA') THEN
        RAISE EXCEPTION 'RN-09: la solicitud ya está % y no admite cambios', OLD.estado;
    END IF;
    IF NOT (
        (OLD.estado = 'PENDIENTE'  AND NEW.estado IN ('PENDIENTE', 'PROGRAMADA', 'RECIBIDA', 'CANCELADA')) OR
        (OLD.estado = 'PROGRAMADA' AND NEW.estado IN ('PROGRAMADA', 'RECIBIDA', 'CANCELADA'))
    ) THEN
        RAISE EXCEPTION 'RN-09: transición de solicitud no permitida: % -> %', OLD.estado, NEW.estado;
    END IF;
    IF NEW.estado = 'PROGRAMADA' AND (NEW.fecha_programada IS NULL OR NEW.fecha_programada < OLD.creada_en) THEN
        RAISE EXCEPTION 'RN-09: programar exige una fecha posterior a la creación de la solicitud';
    END IF;
    NEW.actualizada_en := now();
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS solicitud_estado ON solicitud_recoleccion;
CREATE TRIGGER solicitud_estado BEFORE UPDATE ON solicitud_recoleccion
    FOR EACH ROW EXECUTE FUNCTION trg_solicitud_estado();

-- Auditoría (misma función de 06_reglas.sql)
DROP TRIGGER IF EXISTS aud_solicitud ON solicitud_recoleccion;
CREATE TRIGGER aud_solicitud AFTER INSERT OR UPDATE OR DELETE ON solicitud_recoleccion
    FOR EACH ROW EXECUTE FUNCTION fn_auditar();
