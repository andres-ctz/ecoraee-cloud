-- Pruebas de las reglas de 06_reglas.sql. Corren en una transacción que se revierte al final.
-- Uso: docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/02_reglas.sql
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
    v_gen   BIGINT := (SELECT id FROM usuario WHERE email = 'generador1@demo.local');
    v_tec   BIGINT := (SELECT id FROM usuario WHERE email = 'tecnico1@demo.local');
    v_coord BIGINT := (SELECT id FROM usuario WHERE email = 'coordinador1@demo.local');
    v_norte BIGINT := (SELECT id FROM centro WHERE nombre = 'Acopio Campus Norte');
    v_taller BIGINT := (SELECT id FROM centro WHERE nombre = 'Taller de Reacondicionamiento');
    v_fund  BIGINT := (SELECT id FROM centro WHERE nombre = 'Fundación Tecnología para Todos');
    v_d5    BIGINT; v_d6 BIGINT;  -- equipos propios de la prueba en el acopio norte (no dependen del estado de la demo)
    v_d9    BIGINT := (SELECT id FROM dispositivo WHERE numero_serie = 'SN-DEMO-0009');
    v_d12   BIGINT := (SELECT id FROM dispositivo WHERE numero_serie = 'SN-DEMO-0012');
    v_nr    BIGINT; v_gordo BIGINT; v_t BIGINT; v_t2 BIGINT; v_ev BIGINT; v_res BIGINT; v_ar BIGINT;
BEGIN
    -- RN-02
    PERFORM pg_temp.esperar(format('INSERT INTO evaluacion_tecnica (dispositivo_id, tecnico_id, clasificacion_id) VALUES (%s, %s, 1)', v_d12, v_gen), 'RN-02');
    PERFORM pg_temp.esperar(format('UPDATE dispositivo SET clasificacion_id = 2 WHERE id = %s', v_d12), 'RN-02');

    -- RN-04: equipo no recuperable que llega a REACONDICIONAMIENTO y se intenta asignar
    INSERT INTO dispositivo (numero_serie, categoria_id, marca_id, organizacion_generadora_id, peso_kg)
         VALUES ('SN-TEST-NR', 1, 1, 2, 2) RETURNING id INTO v_nr;
    PERFORM fn_cambiar_estado(v_nr, 'RECOLECTADO', v_tec);
    INSERT INTO evaluacion_tecnica (dispositivo_id, tecnico_id, clasificacion_id) VALUES (v_nr, v_tec, 4);
    UPDATE dispositivo SET clasificacion_id = 4 WHERE id = v_nr;
    PERFORM fn_cambiar_estado(v_nr, 'EVALUADO', v_tec);
    PERFORM fn_cambiar_estado(v_nr, 'REACONDICIONAMIENTO', v_coord);
    PERFORM pg_temp.esperar(format($f$SELECT fn_cambiar_estado(%s, 'ASIGNADO', %s)$f$, v_nr, v_coord), 'RN-04');

    -- RN-05 en resultados de flujo
    INSERT INTO resultado_flujo (escenario_id, algoritmo, flujo_maximo) VALUES ((SELECT id FROM escenario_red WHERE nombre = 'Escenario base'), 'prueba', 0) RETURNING id INTO v_res;
    SELECT id INTO v_ar FROM arista_red WHERE capacidad = 40 LIMIT 1;
    PERFORM pg_temp.esperar(format('INSERT INTO resultado_flujo_arista (resultado_id, arista_id, flujo) VALUES (%s, %s, 41)', v_res, v_ar), 'RN-05');

    -- Transferencias: origen incorrecto, sin evidencia, éxito atómico y exceso de capacidad
    INSERT INTO dispositivo (numero_serie, categoria_id, marca_id, organizacion_generadora_id, peso_kg, centro_actual_id)
         VALUES ('SN-TEST-T1', 1, 1, 2, 1.5, v_norte) RETURNING id INTO v_d5;
    INSERT INTO dispositivo (numero_serie, categoria_id, marca_id, organizacion_generadora_id, peso_kg, centro_actual_id)
         VALUES ('SN-TEST-T2', 1, 1, 2, 1.5, v_norte) RETURNING id INTO v_d6;
    PERFORM pg_temp.esperar(format('SELECT sp_crear_transferencia(%s, %s, %s, ARRAY[%s]::BIGINT[])', v_norte, v_taller, v_coord, v_d9), 'RN-03');  -- el 9 está en el acopio sur
    v_t := sp_crear_transferencia(v_norte, v_taller, v_coord, ARRAY[v_d5, v_d6]);
    PERFORM pg_temp.esperar(format('SELECT sp_ejecutar_transferencia(%s)', v_t), 'sin evidencia');
    INSERT INTO evidencia (transferencia_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
         VALUES (v_t, 'ACTA', 'TRANSFERENCIA', 'evidencias/test/transferencia.pdf', 'transferencia.pdf', v_coord);
    PERFORM sp_ejecutar_transferencia(v_t);
    ASSERT (SELECT count(*) FROM dispositivo WHERE id IN (v_d5, v_d6) AND centro_actual_id = v_taller) = 2, 'FALLÓ: los equipos no cambiaron de centro';
    ASSERT (SELECT estado FROM transferencia WHERE id = v_t) = 'CERRADA', 'FALLÓ: la transferencia no quedó cerrada';
    RAISE NOTICE 'OK  transferencia atómica ejecutada';

    INSERT INTO dispositivo (numero_serie, categoria_id, marca_id, organizacion_generadora_id, peso_kg, centro_actual_id)
         VALUES ('SN-TEST-GORDO', 1, 1, 2, 99, v_norte) RETURNING id INTO v_gordo;
    v_t2 := sp_crear_transferencia(v_norte, v_taller, v_coord, ARRAY[v_gordo]);
    INSERT INTO evidencia (transferencia_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
         VALUES (v_t2, 'ACTA', 'TRANSFERENCIA', 'evidencias/test/transferencia2.pdf', 'transferencia2.pdf', v_coord);
    PERFORM pg_temp.esperar(format('SELECT sp_ejecutar_transferencia(%s)', v_t2), 'RN-05');

    -- Cierre de trazabilidad (RN-08)
    PERFORM pg_temp.esperar(format('SELECT sp_cerrar_trazabilidad(%s, %s, 1, %s)', v_d12, v_fund, v_coord), 'RN-08');   -- el 12 solo está REGISTRADO
    PERFORM fn_cambiar_estado(v_d9, 'ASIGNADO', v_coord);
    INSERT INTO evidencia (dispositivo_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
         VALUES (v_d9, 'FOTO', 'CIERRE', 'evidencias/test/cierre9.jpg', 'cierre9.jpg', v_coord) RETURNING id INTO v_ev;
    PERFORM pg_temp.esperar(format('SELECT sp_cerrar_trazabilidad(%s, %s, %s, %s)', v_d9, v_taller, v_ev, v_coord), 'no corresponde');  -- destino de tipo incorrecto
    PERFORM sp_cerrar_trazabilidad(v_d9, v_fund, v_ev, v_coord);
    ASSERT (SELECT count(*) FROM cierre_trazabilidad WHERE dispositivo_id = v_d9) = 1, 'FALLÓ: no se registró el cierre';
    RAISE NOTICE 'OK  cierre de trazabilidad registrado';

    ASSERT (SELECT count(*) FROM auditoria WHERE tabla IN ('transferencia', 'cierre_trazabilidad', 'evidencia')) >= 4, 'FALLÓ: la auditoría no registró los cambios';
    RAISE NOTICE 'OK  auditoría registrada';
END $$;
ROLLBACK;
