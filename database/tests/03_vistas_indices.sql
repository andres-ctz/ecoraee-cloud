-- Pruebas de 07_vistas.sql y 08_indices.sql. Corren en una transacción que se revierte al final.
-- Uso: docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/03_vistas_indices.sql
BEGIN;
DO $$
DECLARE
    n BIGINT; m BIGINT; r RECORD; plan TEXT;
    faltan TEXT[];
BEGIN
    -- Vista 1: una fila por dispositivo, sin perder ni duplicar equipos en los LEFT JOIN
    SELECT count(*) INTO n FROM v_trazabilidad_dispositivo;
    SELECT count(*) INTO m FROM dispositivo;
    IF n <> m THEN RAISE EXCEPTION 'FALLÓ v_trazabilidad_dispositivo: % filas para % dispositivos', n, m; END IF;
    RAISE NOTICE 'OK  v_trazabilidad_dispositivo: % filas, una por dispositivo', m;
    SELECT count(*) INTO n FROM v_trazabilidad_dispositivo WHERE trazabilidad_cerrada;
    SELECT count(*) INTO m FROM cierre_trazabilidad;
    IF n <> m THEN RAISE EXCEPTION 'FALLÓ v_trazabilidad_dispositivo: % cerrados en la vista y % cierres', n, m; END IF;

    -- Vista 2: el inventario cuadra con los equipos abiertos ubicados en algún centro
    SELECT sum(cantidad) INTO n FROM v_inventario_centro;
    SELECT count(*) INTO m FROM dispositivo d JOIN estado e ON e.id = d.estado_id
     WHERE d.centro_actual_id IS NOT NULL AND e.codigo <> 'CERRADO';
    IF n <> m THEN RAISE EXCEPTION 'FALLÓ v_inventario_centro: suma % y equipos abiertos %', n, m; END IF;
    SELECT count(*) INTO n FROM v_inventario_centro;
    SELECT count(*) INTO m FROM centro;
    IF n <> m THEN RAISE EXCEPTION 'FALLÓ v_inventario_centro: % centros en la vista de %', n, m; END IF;
    RAISE NOTICE 'OK  v_inventario_centro: incluye los % centros y cuadra con los equipos abiertos', n;

    -- Vista 3: mismo número de cambios; el paso 1 de cada equipo no tiene tiempo previo
    SELECT count(*) INTO n FROM v_historial_detallado;
    SELECT count(*) INTO m FROM historial_estado;
    IF n <> m THEN RAISE EXCEPTION 'FALLÓ v_historial_detallado: % filas para % cambios', n, m; END IF;
    SELECT count(*) INTO n FROM v_historial_detallado WHERE paso = 1 AND tiempo_en_estado_anterior IS NOT NULL;
    IF n <> 0 THEN RAISE EXCEPTION 'FALLÓ v_historial_detallado: % primeros pasos con tiempo previo', n; END IF;
    RAISE NOTICE 'OK  v_historial_detallado: % cambios con orden y tiempo entre pasos', m;

    -- Vista 4: un solo resultado por escenario, el más reciente
    SELECT count(*), count(DISTINCT escenario_id) INTO n, m FROM v_ultimo_flujo_escenario;
    IF n <> m THEN RAISE EXCEPTION 'FALLÓ v_ultimo_flujo_escenario: escenarios repetidos'; END IF;
    IF EXISTS (SELECT 1 FROM v_ultimo_flujo_escenario u JOIN resultado_flujo rf
                 ON rf.escenario_id = u.escenario_id AND (rf.ejecutado_en, rf.id) > (u.ejecutado_en, u.resultado_id)) THEN
        RAISE EXCEPTION 'FALLÓ v_ultimo_flujo_escenario: hay un resultado más reciente que el elegido';
    END IF;
    RAISE NOTICE 'OK  v_ultimo_flujo_escenario: % escenarios con su último cálculo', n;

    -- Vista 5: teorema de flujo máximo / corte mínimo (CP-08): la capacidad del corte iguala el flujo máximo
    FOR r IN SELECT escenario, sum(capacidad) AS corte, max(flujo_maximo_escenario) AS flujo
               FROM v_cuellos_botella GROUP BY escenario LOOP
        IF r.corte <> r.flujo THEN
            RAISE EXCEPTION 'FALLÓ v_cuellos_botella: en «%» el corte suma % y el flujo máximo es %', r.escenario, r.corte, r.flujo;
        END IF;
        RAISE NOTICE 'OK  v_cuellos_botella: «%» corte mínimo = flujo máximo = %', r.escenario, r.flujo;
    END LOOP;

    -- Índices de 08_indices.sql presentes
    SELECT array_agg(i) INTO faltan FROM unnest(ARRAY[
        'ix_historial_dispositivo_fecha', 'ix_dispositivo_centro_estado', 'ix_dispositivo_estado', 'ix_dispositivo_lote',
        'ix_evidencia_dispositivo', 'ix_evidencia_transferencia', 'ix_evaluacion_dispositivo',
        'ix_transferencia_detalle_dispositivo', 'ix_auditoria_registro', 'ix_resultado_flujo_escenario_fecha']) AS i
     WHERE NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = i);
    IF faltan IS NOT NULL THEN RAISE EXCEPTION 'FALLÓ índices: faltan %', faltan; END IF;
    RAISE NOTICE 'OK  los 10 índices de 08_indices.sql existen';

    -- El planificador puede usar el índice del historial (con la base demo pequeña prefiere Seq Scan,
    -- por eso se desactiva solo para esta comprobación; la mejora real se mide en database/optimizacion).
    SET LOCAL enable_seqscan = off;
    plan := '';
    FOR r IN EXECUTE 'EXPLAIN SELECT * FROM historial_estado WHERE dispositivo_id = 1 ORDER BY cambiado_en' LOOP
        plan := plan || r."QUERY PLAN" || ' ';
    END LOOP;
    IF position('ix_historial_dispositivo_fecha' IN plan) = 0 THEN
        RAISE EXCEPTION 'FALLÓ: el historial no usa ix_historial_dispositivo_fecha (%)', plan;
    END IF;
    RAISE NOTICE 'OK  el historial por dispositivo usa ix_historial_dispositivo_fecha';
END $$;
ROLLBACK;
