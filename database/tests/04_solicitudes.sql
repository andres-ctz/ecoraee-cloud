-- Pruebas de 09_solicitudes.sql (RN-09). Corren en una transacción que se revierte al final.
-- Uso: docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/04_solicitudes.sql
BEGIN;
CREATE FUNCTION pg_temp.esperar(p_sql TEXT, p_fragmento TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    EXECUTE p_sql;
    RAISE EXCEPTION 'FALLÓ: no hubo error y se esperaba "%"', p_fragmento;
EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'FALLÓ%' THEN RAISE; END IF;
    IF position(p_fragmento IN SQLERRM) = 0 THEN RAISE EXCEPTION 'FALLÓ: se esperaba "%" y llegó "%"', p_fragmento, SQLERRM; END IF;
    RAISE NOTICE 'OK  bloqueado -> %', SQLERRM;
END $$;

DO $$
DECLARE
    v_gen    BIGINT := (SELECT id FROM usuario WHERE email = 'generador1@demo.local');
    v_org    BIGINT := (SELECT organizacion_id FROM usuario WHERE email = 'generador1@demo.local');
    v_op     BIGINT := (SELECT id FROM usuario WHERE email = 'operador1@demo.local');
    v_norte  BIGINT := (SELECT id FROM centro WHERE nombre = 'Acopio Campus Norte');
    v_taller BIGINT := (SELECT id FROM centro WHERE nombre = 'Taller de Reacondicionamiento');
    v_lote   BIGINT; v_lote2 BIGINT; v_s BIGINT; v_s2 BIGINT;
BEGIN
    INSERT INTO lote (codigo, organizacion_generadora_id, creado_por) VALUES ('LOT-TEST-S1', v_org, v_gen) RETURNING id INTO v_lote;
    INSERT INTO lote (codigo, organizacion_generadora_id, creado_por) VALUES ('LOT-TEST-S2', v_org, v_gen) RETURNING id INTO v_lote2;

    -- a) destino debe ser un acopio activo
    PERFORM pg_temp.esperar(format($q$INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id)
                                     VALUES ('RECOLECCION', %s, %s, %s)$q$, v_lote, v_gen, v_taller), 'RN-09: la solicitud debe dirigirse');
    -- a) empieza en PENDIENTE
    PERFORM pg_temp.esperar(format($q$INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id, estado)
                                     VALUES ('RECOLECCION', %s, %s, %s, 'RECIBIDA')$q$, v_lote, v_gen, v_norte), 'empieza en PENDIENTE');

    INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id)
         VALUES ('RECOLECCION', v_lote, v_gen, v_norte) RETURNING id INTO v_s;
    RAISE NOTICE 'OK  solicitud creada en PENDIENTE';

    -- b) una sola activa por lote
    PERFORM pg_temp.esperar(format($q$INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id)
                                     VALUES ('ENTREGA', %s, %s, %s)$q$, v_lote, v_gen, v_norte), 'ya tiene una solicitud activa');

    -- d) programar exige fecha válida
    PERFORM pg_temp.esperar(format($q$UPDATE solicitud_recoleccion SET estado = 'PROGRAMADA' WHERE id = %s$q$, v_s), 'programar exige una fecha');
    PERFORM pg_temp.esperar(format($q$UPDATE solicitud_recoleccion SET estado = 'PROGRAMADA', fecha_programada = now() - interval '2 days' WHERE id = %s$q$, v_s), 'programar exige una fecha');
    UPDATE solicitud_recoleccion SET estado = 'PROGRAMADA', fecha_programada = now() + interval '1 day' WHERE id = v_s;
    UPDATE solicitud_recoleccion SET fecha_programada = now() + interval '2 days' WHERE id = v_s;  -- reprogramar
    ASSERT (SELECT actualizada_en IS NOT NULL FROM solicitud_recoleccion WHERE id = v_s), 'FALLÓ: no registró la actualización';
    RAISE NOTICE 'OK  programada y reprogramada';

    -- c) PROGRAMADA no vuelve a PENDIENTE
    PERFORM pg_temp.esperar(format($q$UPDATE solicitud_recoleccion SET estado = 'PENDIENTE' WHERE id = %s$q$, v_s), 'transición de solicitud no permitida');

    -- c) los estados finales no cambian
    UPDATE solicitud_recoleccion SET estado = 'CANCELADA' WHERE id = v_s;
    PERFORM pg_temp.esperar(format($q$UPDATE solicitud_recoleccion SET estado = 'PROGRAMADA', fecha_programada = now() + interval '1 day' WHERE id = %s$q$, v_s), 'no admite cambios');
    RAISE NOTICE 'OK  cancelada y bloqueada';

    -- b) cancelada libera el lote para una nueva solicitud
    INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id)
         VALUES ('ENTREGA', v_lote, v_gen, v_norte) RETURNING id INTO v_s2;
    RAISE NOTICE 'OK  nueva solicitud tras cancelar';

    -- a) lote ya recibido no admite solicitudes
    INSERT INTO recepcion (lote_id, centro_id, operador_id) VALUES (v_lote2, v_norte, v_op);
    PERFORM pg_temp.esperar(format($q$INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id)
                                     VALUES ('RECOLECCION', %s, %s, %s)$q$, v_lote2, v_gen, v_norte), 'ya fue recibido');

    -- Auditoría
    ASSERT (SELECT count(*) FROM auditoria WHERE tabla = 'solicitud_recoleccion' AND registro_id = v_s::text) >= 4,
           'FALLÓ: la solicitud no quedó auditada';
    RAISE NOTICE 'OK  auditoría registrada';
END $$;
ROLLBACK;
