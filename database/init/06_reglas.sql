-- =====================================================================
-- EcoRAEE Cloud - 06_reglas.sql
-- Reglas de negocio aplicadas en la propia base (valen aunque alguien escriba directo en SQL):
--   RN-02 solo un técnico evaluador evalúa/clasifica     RN-03 movimiento completo para cerrarse
--   RN-04 no recuperable no se asigna a beneficiario     RN-05 flujo/transferencia <= capacidad de la arista
--   RN-06 transferencia atómica                          RN-08 cierre con destino, fecha y evidencia
-- En una base ya creada: docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/06_reglas.sql
-- =====================================================================

-- RN-02 -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_evaluacion_solo_tecnico() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_rol VARCHAR;
BEGIN
    SELECT r.codigo INTO v_rol FROM usuario u JOIN rol r ON r.id = u.rol_id
     WHERE u.id = NEW.tecnico_id AND u.activo;
    IF v_rol IS DISTINCT FROM 'TECNICO_EVALUADOR' THEN
        RAISE EXCEPTION 'RN-02: solo un técnico evaluador activo puede registrar una evaluación';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS evaluacion_solo_tecnico ON evaluacion_tecnica;
CREATE TRIGGER evaluacion_solo_tecnico BEFORE INSERT ON evaluacion_tecnica
    FOR EACH ROW EXECUTE FUNCTION trg_evaluacion_solo_tecnico();

-- RN-02 (clasificación solo vía evaluación) y RN-04 ----------------------------
CREATE OR REPLACE FUNCTION trg_dispositivo_reglas() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.clasificacion_id IS NOT NULL AND NEW.clasificacion_id IS DISTINCT FROM OLD.clasificacion_id
       AND NOT EXISTS (SELECT 1 FROM evaluacion_tecnica
                        WHERE dispositivo_id = NEW.id AND clasificacion_id = NEW.clasificacion_id) THEN
        RAISE EXCEPTION 'RN-02: la clasificación debe provenir de una evaluación técnica registrada';
    END IF;
    IF NEW.estado_id IS DISTINCT FROM OLD.estado_id
       AND NEW.estado_id = (SELECT id FROM estado WHERE codigo = 'ASIGNADO')
       AND NOT COALESCE((SELECT es_asignable_beneficiario FROM clasificacion WHERE id = NEW.clasificacion_id), FALSE) THEN
        RAISE EXCEPTION 'RN-04: un dispositivo no recuperable (o sin clasificar) no puede asignarse a un beneficiario';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS dispositivo_reglas ON dispositivo;
CREATE TRIGGER dispositivo_reglas BEFORE UPDATE ON dispositivo
    FOR EACH ROW EXECUTE FUNCTION trg_dispositivo_reglas();

-- RN-05 en resultados de flujo ------------------------------------------------
CREATE OR REPLACE FUNCTION trg_flujo_dentro_de_capacidad() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.flujo > (SELECT capacidad FROM arista_red WHERE id = NEW.arista_id) THEN
        RAISE EXCEPTION 'RN-05: el flujo de la arista % supera su capacidad', NEW.arista_id;
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS flujo_dentro_de_capacidad ON resultado_flujo_arista;
CREATE TRIGGER flujo_dentro_de_capacidad BEFORE INSERT OR UPDATE ON resultado_flujo_arista
    FOR EACH ROW EXECUTE FUNCTION trg_flujo_dentro_de_capacidad();

-- Transferencias (RN-03, RN-05, RN-06) -------------------------------------------
CREATE OR REPLACE FUNCTION sp_crear_transferencia(p_origen BIGINT, p_destino BIGINT,
                                                  p_responsable BIGINT, p_dispositivos BIGINT[])
RETURNS BIGINT LANGUAGE plpgsql AS $$
DECLARE v_id BIGINT;
BEGIN
    IF p_dispositivos IS NULL OR cardinality(p_dispositivos) = 0 THEN
        RAISE EXCEPTION 'RN-03: la transferencia debe incluir al menos un dispositivo';
    END IF;
    IF (SELECT count(*) FROM dispositivo WHERE id = ANY(p_dispositivos)) <> cardinality(p_dispositivos) THEN
        RAISE EXCEPTION 'RN-03: algún dispositivo de la transferencia no existe';
    END IF;
    IF EXISTS (SELECT 1 FROM dispositivo WHERE id = ANY(p_dispositivos)
                  AND centro_actual_id IS DISTINCT FROM p_origen) THEN
        RAISE EXCEPTION 'RN-03: algún dispositivo no está en el centro de origen';
    END IF;
    INSERT INTO transferencia (centro_origen_id, centro_destino_id, responsable_id)
         VALUES (p_origen, p_destino, p_responsable) RETURNING id INTO v_id;
    INSERT INTO transferencia_detalle (transferencia_id, dispositivo_id)
         SELECT v_id, unnest(p_dispositivos);
    RETURN v_id;
END $$;

-- Ejecuta la transferencia: todo o nada (RN-06). La capacidad se toma de la arista origen->destino
-- del "Escenario base", acumulando los kg ya transferidos en el mes (RN-05).
CREATE OR REPLACE FUNCTION sp_ejecutar_transferencia(p_transferencia BIGINT) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
    t        transferencia%ROWTYPE;
    v_cap    NUMERIC;
    v_nuevo  NUMERIC;
    v_previo NUMERIC;
BEGIN
    SELECT * INTO t FROM transferencia WHERE id = p_transferencia FOR UPDATE;
    IF NOT FOUND OR t.estado <> 'PENDIENTE' THEN
        RAISE EXCEPTION 'RN-03: la transferencia % no existe o ya no está pendiente', p_transferencia;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM evidencia WHERE transferencia_id = p_transferencia) THEN
        RAISE EXCEPTION 'RN-03: la transferencia no puede cerrarse sin evidencia';
    END IF;
    IF NOT (SELECT activo FROM centro WHERE id = t.centro_destino_id) THEN
        RAISE EXCEPTION 'RN-03: el centro de destino no está activo';
    END IF;

    PERFORM 1 FROM dispositivo d JOIN transferencia_detalle td ON td.dispositivo_id = d.id
      WHERE td.transferencia_id = p_transferencia FOR UPDATE OF d;
    IF EXISTS (SELECT 1 FROM dispositivo d JOIN transferencia_detalle td ON td.dispositivo_id = d.id
                WHERE td.transferencia_id = p_transferencia
                  AND d.centro_actual_id IS DISTINCT FROM t.centro_origen_id) THEN
        RAISE EXCEPTION 'RN-06: algún dispositivo ya no está en el centro de origen';
    END IF;

    SELECT capacidad INTO v_cap FROM arista_red
     WHERE escenario_id = (SELECT id FROM escenario_red WHERE nombre = 'Escenario base')
       AND centro_origen_id = t.centro_origen_id AND centro_destino_id = t.centro_destino_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'RN-05: no existe una conexión entre el centro de origen y el de destino';
    END IF;
    SELECT COALESCE(sum(d.peso_kg), 0) INTO v_nuevo FROM dispositivo d
      JOIN transferencia_detalle td ON td.dispositivo_id = d.id WHERE td.transferencia_id = p_transferencia;
    SELECT COALESCE(sum(d.peso_kg), 0) INTO v_previo
      FROM transferencia t2
      JOIN transferencia_detalle td2 ON td2.transferencia_id = t2.id
      JOIN dispositivo d ON d.id = td2.dispositivo_id
     WHERE t2.estado = 'CERRADA' AND t2.centro_origen_id = t.centro_origen_id
       AND t2.centro_destino_id = t.centro_destino_id
       AND date_trunc('month', t2.cerrada_en) = date_trunc('month', now());
    IF v_previo + v_nuevo > v_cap THEN
        RAISE EXCEPTION 'RN-05: la transferencia (% kg) supera la capacidad disponible de la arista (% kg)',
            v_nuevo, v_cap - v_previo;
    END IF;

    UPDATE dispositivo SET centro_actual_id = t.centro_destino_id
     WHERE id IN (SELECT dispositivo_id FROM transferencia_detalle WHERE transferencia_id = p_transferencia);
    UPDATE transferencia SET estado = 'CERRADA', cerrada_en = clock_timestamp() WHERE id = p_transferencia;
END $$;

-- Cierre de trazabilidad (RN-08) ---------------------------------------------------
CREATE OR REPLACE FUNCTION sp_cerrar_trazabilidad(p_dispositivo BIGINT, p_centro_destino BIGINT,
                                                  p_evidencia BIGINT, p_usuario BIGINT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
    v_estado       VARCHAR;
    v_tipo_destino VARCHAR;
    v_tipo_centro  VARCHAR;
    v_esperado     VARCHAR;
BEGIN
    SELECT e.codigo INTO v_estado FROM dispositivo d JOIN estado e ON e.id = d.estado_id
     WHERE d.id = p_dispositivo FOR UPDATE OF d;
    IF NOT FOUND THEN RAISE EXCEPTION 'El dispositivo % no existe', p_dispositivo; END IF;
    v_tipo_destino := CASE v_estado WHEN 'ASIGNADO' THEN 'REACONDICIONADO_ASIGNADO'
                                    WHEN 'VALORIZADO' THEN 'RECICLADO'
                                    WHEN 'DISPOSICION' THEN 'DISPOSICION' END;
    IF v_tipo_destino IS NULL THEN
        RAISE EXCEPTION 'RN-08: para cerrar, el dispositivo debe estar ASIGNADO, VALORIZADO o en DISPOSICION (está %)', v_estado;
    END IF;
    SELECT t.codigo INTO v_tipo_centro FROM centro c JOIN tipo_centro t ON t.id = c.tipo_centro_id
     WHERE c.id = p_centro_destino AND c.activo;
    v_esperado := CASE v_tipo_destino WHEN 'REACONDICIONADO_ASIGNADO' THEN 'BENEFICIARIO'
                                      WHEN 'RECICLADO' THEN 'RECICLAJE' ELSE 'DISPOSICION' END;
    IF v_tipo_centro IS DISTINCT FROM v_esperado THEN
        RAISE EXCEPTION 'RN-08: el destino final no corresponde al tratamiento (%)', v_tipo_destino;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM evidencia WHERE id = p_evidencia AND dispositivo_id = p_dispositivo
                      AND proposito = 'CIERRE') THEN
        RAISE EXCEPTION 'RN-08: el cierre requiere una evidencia de cierre del dispositivo';
    END IF;
    PERFORM fn_cambiar_estado(p_dispositivo, 'CERRADO', p_usuario, 'Trazabilidad cerrada');
    UPDATE dispositivo SET centro_actual_id = p_centro_destino WHERE id = p_dispositivo;
    INSERT INTO cierre_trazabilidad (dispositivo_id, centro_destino_id, tipo_destino, fecha_confirmacion,
                                     confirmado_por, evidencia_id)
         VALUES (p_dispositivo, p_centro_destino, v_tipo_destino, clock_timestamp(), p_usuario, p_evidencia);
END $$;

-- Auditoría (RF-BD-05 / seguridad): quién cambió qué. El backend fija app.usuario_id en cada petición.
CREATE OR REPLACE FUNCTION fn_auditar() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_old JSONB; v_new JSONB;
BEGIN
    v_old := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END;
    v_new := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END;
    INSERT INTO auditoria (tabla, registro_id, accion, usuario_id, datos_anteriores, datos_nuevos)
    VALUES (TG_TABLE_NAME,
            COALESCE(COALESCE(v_new, v_old)->>'id', COALESCE(v_new, v_old)->>'dispositivo_id'),
            TG_OP, NULLIF(current_setting('app.usuario_id', true), '')::BIGINT, v_old, v_new);
    RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS aud_dispositivo ON dispositivo;
CREATE TRIGGER aud_dispositivo        AFTER INSERT OR UPDATE OR DELETE ON dispositivo         FOR EACH ROW EXECUTE FUNCTION fn_auditar();
DROP TRIGGER IF EXISTS aud_evaluacion_tecnica ON evaluacion_tecnica;
CREATE TRIGGER aud_evaluacion_tecnica AFTER INSERT OR UPDATE OR DELETE ON evaluacion_tecnica  FOR EACH ROW EXECUTE FUNCTION fn_auditar();
DROP TRIGGER IF EXISTS aud_transferencia ON transferencia;
CREATE TRIGGER aud_transferencia      AFTER INSERT OR UPDATE OR DELETE ON transferencia       FOR EACH ROW EXECUTE FUNCTION fn_auditar();
DROP TRIGGER IF EXISTS aud_evidencia ON evidencia;
CREATE TRIGGER aud_evidencia          AFTER INSERT OR UPDATE OR DELETE ON evidencia           FOR EACH ROW EXECUTE FUNCTION fn_auditar();
DROP TRIGGER IF EXISTS aud_cierre ON cierre_trazabilidad;
CREATE TRIGGER aud_cierre             AFTER INSERT OR UPDATE OR DELETE ON cierre_trazabilidad FOR EACH ROW EXECUTE FUNCTION fn_auditar();
