-- Pruebas ACID en una sola sesión (RF-BD-07, RNF-04). Todo corre en una transacción que se revierte.
-- El aislamiento entre sesiones y los bloqueos se prueban en 05_concurrencia.sh;
-- la durabilidad y la recuperación, en database/respaldo/respaldo_y_recuperacion.sh.
-- Uso: docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/05_acid.sql
BEGIN;
CREATE TEMP TABLE pg_temp.ctx AS
SELECT (SELECT id FROM usuario WHERE email = 'generador1@demo.local')   AS gen,
       (SELECT organizacion_id FROM usuario WHERE email = 'generador1@demo.local') AS org,
       (SELECT id FROM usuario WHERE email = 'coordinador1@demo.local') AS coord,
       (SELECT id FROM centro WHERE nombre = 'Acopio Campus Norte')    AS norte,
       (SELECT id FROM centro WHERE nombre = 'Taller de Reacondicionamiento') AS taller;

-- ------------------------------------------------------------------ A. Atomicidad
-- Un lote de 3 equipos donde el tercero viola una restricción: no debe quedar NADA del lote.
DO $$
DECLARE c pg_temp.ctx; v_lote BIGINT;
BEGIN
    SELECT * INTO c FROM pg_temp.ctx;
    BEGIN  -- subtransacción: equivale a una transacción de la API que falla a mitad de camino
        INSERT INTO lote (codigo, organizacion_generadora_id, creado_por) VALUES ('LOT-ACID-A', c.org, c.gen) RETURNING id INTO v_lote;
        INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, lote_id) VALUES (1, 1, c.org, 2.5, v_lote);
        INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, lote_id) VALUES (1, 1, c.org, 3.0, v_lote);
        INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, lote_id) VALUES (1, 1, c.org, -1, v_lote);
        RAISE EXCEPTION 'FALLÓ: el peso negativo debió rechazarse';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK  A1 el tercer equipo viola ck_dispositivo_peso -> %', SQLERRM;
    END;
    ASSERT NOT EXISTS (SELECT 1 FROM lote WHERE codigo = 'LOT-ACID-A'), 'FALLÓ: quedó el lote a medias';
    RAISE NOTICE 'OK  A1 atomicidad: no quedó ni el lote ni los 2 equipos válidos (todo o nada)';
END $$;

-- Transferencia que supera la capacidad de la arista (RN-05): no se mueve ningún equipo.
DO $$
DECLARE c pg_temp.ctx; v_t BIGINT; v_d1 BIGINT; v_d2 BIGINT;
BEGIN
    SELECT * INTO c FROM pg_temp.ctx;
    INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, centro_actual_id, modelo)
         VALUES (1, 1, c.org, 30, c.norte, 'ACID-1') RETURNING id INTO v_d1;
    INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, centro_actual_id, modelo)
         VALUES (1, 1, c.org, 30, c.norte, 'ACID-2') RETURNING id INTO v_d2;   -- 60 kg > 40 kg de la arista Norte -> Taller
    v_t := sp_crear_transferencia(c.norte, c.taller, c.coord, ARRAY[v_d1, v_d2]);
    INSERT INTO evidencia (transferencia_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
         VALUES (v_t, 'ACTA', 'TRANSFERENCIA', 'acid/' || gen_random_uuid(), 'acta.pdf', c.coord);
    BEGIN
        PERFORM sp_ejecutar_transferencia(v_t);
        RAISE EXCEPTION 'FALLÓ: la transferencia debió rechazarse por capacidad';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FALLÓ%' THEN RAISE; END IF;
        RAISE NOTICE 'OK  A2 rechazada -> %', SQLERRM;
    END;
    ASSERT (SELECT count(*) FROM dispositivo WHERE id IN (v_d1, v_d2) AND centro_actual_id = c.norte) = 2,
           'FALLÓ: algún equipo cambió de centro';
    ASSERT (SELECT estado FROM transferencia WHERE id = v_t) = 'PENDIENTE', 'FALLÓ: la transferencia cambió de estado';
    RAISE NOTICE 'OK  A2 atomicidad (RN-06): los dos equipos siguen en el origen y la transferencia sigue PENDIENTE';
END $$;

-- ------------------------------------------------------------------ C. Consistencia
DO $$
DECLARE c pg_temp.ctx; v_d BIGINT; v_antes JSONB; v_despues JSONB; v_t BIGINT;
BEGIN
    SELECT * INTO c FROM pg_temp.ctx;
    -- C1: una transición fuera de la relación δ no altera el estado
    INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg, centro_actual_id, modelo)
         VALUES (1, 1, c.org, 5, c.norte, 'ACID-3') RETURNING id INTO v_d;
    BEGIN
        PERFORM fn_cambiar_estado(v_d, 'CERRADO', c.coord, 'saltarse el ciclo');
        RAISE EXCEPTION 'FALLÓ: se permitió REGISTRADO -> CERRADO';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FALLÓ%' THEN RAISE; END IF;
        RAISE NOTICE 'OK  C1 transición inválida rechazada -> %', SQLERRM;
    END;
    ASSERT (SELECT e.codigo FROM dispositivo d JOIN estado e ON e.id = d.estado_id WHERE d.id = v_d) = 'REGISTRADO';
    ASSERT NOT EXISTS (SELECT 1 FROM historial_estado WHERE dispositivo_id = v_d), 'FALLÓ: quedó historial huérfano';

    -- C2: integridad referencial
    BEGIN
        INSERT INTO dispositivo (categoria_id, marca_id, organizacion_generadora_id, peso_kg) VALUES (1, 1, -999, 1);
        RAISE EXCEPTION 'FALLÓ: se aceptó una organización inexistente';
    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'OK  C2 clave foránea -> %', split_part(SQLERRM, E'\n', 1);
    END;

    -- C3: invariante de conservación del inventario: una transferencia válida mueve equipos
    -- pero no crea ni destruye ninguno (Σ equipos por centro constante).
    -- Las pruebas de la API consumen la capacidad mensual de esta arista; aquí se amplía solo
    -- dentro de esta transacción (se revierte) para que C3 no dependa de lo ya transferido.
    UPDATE arista_red SET capacidad = capacidad + 1000
     WHERE escenario_id = (SELECT id FROM escenario_red WHERE nombre = 'Escenario base')
       AND centro_origen_id = c.norte AND centro_destino_id = c.taller;
    SELECT jsonb_object_agg(COALESCE(centro_actual_id, 0), n) INTO v_antes
      FROM (SELECT centro_actual_id, count(*) n FROM dispositivo GROUP BY 1) x;
    v_t := sp_crear_transferencia(c.norte, c.taller, c.coord, ARRAY[v_d]);   -- 5 kg, cabe en la arista
    INSERT INTO evidencia (transferencia_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
         VALUES (v_t, 'ACTA', 'TRANSFERENCIA', 'acid/' || gen_random_uuid(), 'acta.pdf', c.coord);
    PERFORM sp_ejecutar_transferencia(v_t);
    SELECT jsonb_object_agg(COALESCE(centro_actual_id, 0), n) INTO v_despues
      FROM (SELECT centro_actual_id, count(*) n FROM dispositivo GROUP BY 1) x;
    ASSERT (v_antes->>c.norte::text)::int - 1 = COALESCE((v_despues->>c.norte::text)::int, 0)
       AND COALESCE((v_antes->>c.taller::text)::int, 0) + 1 = (v_despues->>c.taller::text)::int,
           'FALLÓ: el origen y el destino no se actualizaron juntos';
    ASSERT (SELECT sum(value::int) FROM jsonb_each_text(v_antes)) = (SELECT sum(value::int) FROM jsonb_each_text(v_despues)),
           'FALLÓ: cambió el total de equipos';
    RAISE NOTICE 'OK  C3 origen -1, destino +1, total constante (RN-06)';
    ASSERT (SELECT count(*) FROM auditoria WHERE tabla = 'transferencia' AND registro_id = v_t::text) >= 2,
           'FALLÓ: la transferencia no quedó auditada';
    RAISE NOTICE 'OK  C4 la transferencia quedó en la auditoría (alta y cierre)';
END $$;

-- ------------------------------------------------------------------ Rollback parcial con SAVEPOINT
SAVEPOINT antes_de_error;
INSERT INTO lote (codigo, organizacion_generadora_id, creado_por)
     SELECT 'LOT-ACID-SP', org, gen FROM pg_temp.ctx;
ROLLBACK TO SAVEPOINT antes_de_error;
DO $$ BEGIN
    ASSERT NOT EXISTS (SELECT 1 FROM lote WHERE codigo = 'LOT-ACID-SP');
    ASSERT EXISTS (SELECT 1 FROM dispositivo WHERE modelo = 'ACID-3'), 'FALLÓ: el savepoint deshizo trabajo anterior';
    RAISE NOTICE 'OK  SP ROLLBACK TO SAVEPOINT deshace solo lo posterior; lo anterior sigue en la transacción';
END $$;

-- ------------------------------------------------------------------ Rollback total
ROLLBACK;
SELECT CASE WHEN count(*) = 0 THEN 'OK  R  ROLLBACK final: ningún equipo de prueba quedó en la base'
            ELSE 'FALLÓ: quedaron datos de prueba' END AS resultado
  FROM dispositivo WHERE modelo LIKE 'ACID-%';
