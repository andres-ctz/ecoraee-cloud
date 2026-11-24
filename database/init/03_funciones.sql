-- =====================================================================
-- EcoRAEE Cloud - 03_funciones.sql
-- fn_cambiar_estado: único punto de entrada para mover un dispositivo por el
-- ciclo de trazabilidad. Valida la relación T (transicion_estado), exige
-- clasificación antes de "Evaluado" y deja el registro en historial_estado.
-- Es atómica: si algo falla, no cambia nada (RN-01, RN-06, CP-03, CP-05).
-- =====================================================================

CREATE OR REPLACE FUNCTION fn_cambiar_estado(
    p_dispositivo_id  BIGINT,
    p_estado_codigo   VARCHAR,
    p_usuario_id      BIGINT,
    p_nota            TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_actual  SMALLINT;
    v_clasificacion  SMALLINT;
    v_estado_nuevo   SMALLINT;
BEGIN
    -- Bloquea la fila para evitar cambios concurrentes sobre el mismo dispositivo.
    SELECT estado_id, clasificacion_id
      INTO v_estado_actual, v_clasificacion
      FROM dispositivo
     WHERE id = p_dispositivo_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El dispositivo % no existe', p_dispositivo_id;
    END IF;

    SELECT id INTO v_estado_nuevo FROM estado WHERE codigo = p_estado_codigo;
    IF v_estado_nuevo IS NULL THEN
        RAISE EXCEPTION 'El estado % no existe', p_estado_codigo;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM transicion_estado
                    WHERE estado_origen_id = v_estado_actual
                      AND estado_destino_id = v_estado_nuevo) THEN
        RAISE EXCEPTION 'Transición no permitida para el dispositivo %: % -> %',
            p_dispositivo_id,
            (SELECT codigo FROM estado WHERE id = v_estado_actual),
            p_estado_codigo;
    END IF;

    IF p_estado_codigo = 'EVALUADO' AND v_clasificacion IS NULL THEN
        RAISE EXCEPTION 'El dispositivo % no puede pasar a EVALUADO sin clasificación técnica',
            p_dispositivo_id;
    END IF;

    UPDATE dispositivo SET estado_id = v_estado_nuevo WHERE id = p_dispositivo_id;

    INSERT INTO historial_estado
        (dispositivo_id, estado_anterior_id, estado_nuevo_id, usuario_id, cambiado_en, nota)
    VALUES
        (p_dispositivo_id, v_estado_actual, v_estado_nuevo, p_usuario_id, clock_timestamp(), p_nota);
END;
$$;
