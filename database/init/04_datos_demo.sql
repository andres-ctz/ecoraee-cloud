-- =====================================================================
-- EcoRAEE Cloud - 04_datos_demo.sql
-- Datos 100 % sintéticos (RNF-10): organizaciones, personas y equipos ficticios.
-- Las contraseñas NO se guardan aquí: password_hash queda en un valor que no
-- permite iniciar sesión hasta que el backend establezca contraseñas reales.
-- Se asume una base recién creada (los IDs de identidad empiezan en 1).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Organizaciones, usuarios y centros
-- ---------------------------------------------------------------------
INSERT INTO organizacion (nombre, tipo) VALUES
    ('Universidad Modelo',                    'ADMINISTRACION'),
    ('Facultad de Ingeniería (demo)',         'GENERADOR'),
    ('Facultad de Ciencias (demo)',           'GENERADOR'),
    ('Dirección Administrativa (demo)',       'GENERADOR'),
    ('Red de Centros Universitarios (demo)',  'OPERADORA'),
    ('Gestor Verde Andino S.A. (demo)',       'GESTOR'),
    ('Fundación Tecnología para Todos (demo)','BENEFICIARIA'),
    ('Escuela Rural Los Pinos (demo)',        'BENEFICIARIA');

INSERT INTO usuario (organizacion_id, rol_id, nombre_completo, email, password_hash) VALUES
    ((SELECT id FROM organizacion WHERE nombre = 'Universidad Modelo'),                     7, 'Admin Demo',          'admin@demo.local',          'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Universidad Modelo'),                     8, 'Comité Demo',         'comite@demo.local',         'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Facultad de Ingeniería (demo)'),          1, 'Generador Ingeniería','generador1@demo.local',     'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Facultad de Ciencias (demo)'),            1, 'Generador Ciencias',  'generador2@demo.local',     'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Dirección Administrativa (demo)'),        1, 'Generador Dirección', 'generador3@demo.local',     'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   2, 'Operador Uno',        'operador1@demo.local',      'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   3, 'Técnico Uno',         'tecnico1@demo.local',       'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   3, 'Técnico Dos',         'tecnico2@demo.local',       'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   4, 'Coordinador Uno',     'coordinador1@demo.local',   'PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Gestor Verde Andino S.A. (demo)'),        5, 'Reciclador Uno',      'reacondicionador1@demo.local','PENDIENTE_ESTABLECER'),
    ((SELECT id FROM organizacion WHERE nombre = 'Fundación Tecnología para Todos (demo)'), 6, 'Beneficiario Uno',   'beneficiario1@demo.local',  'PENDIENTE_ESTABLECER');

INSERT INTO centro (organizacion_id, tipo_centro_id, nombre, capacidad_kg_periodo) VALUES
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   1, 'Acopio Campus Norte',               200),
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   1, 'Acopio Campus Sur',                 150),
    ((SELECT id FROM organizacion WHERE nombre = 'Red de Centros Universitarios (demo)'),   2, 'Taller de Reacondicionamiento',      70),
    ((SELECT id FROM organizacion WHERE nombre = 'Gestor Verde Andino S.A. (demo)'),        3, 'Planta de Reciclaje Verde Andino',  120),
    ((SELECT id FROM organizacion WHERE nombre = 'Gestor Verde Andino S.A. (demo)'),        4, 'Disposición Controlada Demo',        80),
    ((SELECT id FROM organizacion WHERE nombre = 'Fundación Tecnología para Todos (demo)'), 5, 'Fundación Tecnología para Todos',    40),
    ((SELECT id FROM organizacion WHERE nombre = 'Escuela Rural Los Pinos (demo)'),         5, 'Escuela Rural Los Pinos',            25);

-- ---------------------------------------------------------------------
-- Red de flujo: escenario base con capacidades en kg por periodo (mensual)
-- ---------------------------------------------------------------------
INSERT INTO escenario_red (nombre, descripcion, unidad, periodo) VALUES
    ('Escenario base', 'Capacidades iniciales de la red de recuperación', 'KG', 'mensual');

INSERT INTO arista_red (escenario_id, centro_origen_id, centro_destino_id, capacidad)
SELECT (SELECT id FROM escenario_red WHERE nombre = 'Escenario base'),
       (SELECT id FROM centro WHERE nombre = a.origen),
       (SELECT id FROM centro WHERE nombre = a.destino),
       a.capacidad
FROM (VALUES
    ('Acopio Campus Norte',            'Taller de Reacondicionamiento',     40),
    ('Acopio Campus Norte',            'Planta de Reciclaje Verde Andino',  60),
    ('Acopio Campus Sur',              'Taller de Reacondicionamiento',     30),
    ('Acopio Campus Sur',              'Planta de Reciclaje Verde Andino',  50),
    ('Acopio Campus Sur',              'Disposición Controlada Demo',       20),
    ('Taller de Reacondicionamiento',  'Fundación Tecnología para Todos',   35),
    ('Taller de Reacondicionamiento',  'Escuela Rural Los Pinos',           25),
    ('Planta de Reciclaje Verde Andino','Disposición Controlada Demo',      25)
) AS a(origen, destino, capacidad);

-- ---------------------------------------------------------------------
-- Lotes, dispositivos y ciclo de trazabilidad
--   Lote 1 (dispositivos 1-6):  recibido en Campus Norte y evaluado
--   Lote 2 (dispositivos 7-11): recibido en Campus Sur y evaluado
--   Lote 3 (dispositivos 12-15): solo registrado, con solicitud pendiente
--   Dispositivos 1 a 4: ciclo completo hasta el cierre de trazabilidad
-- ---------------------------------------------------------------------
DO $$
DECLARE
    v_operador   BIGINT := (SELECT id FROM usuario WHERE email = 'operador1@demo.local');
    v_tecnico    BIGINT := (SELECT id FROM usuario WHERE email = 'tecnico1@demo.local');
    v_coord      BIGINT := (SELECT id FROM usuario WHERE email = 'coordinador1@demo.local');
    v_gen1       BIGINT := (SELECT id FROM usuario WHERE email = 'generador1@demo.local');
    v_gen2       BIGINT := (SELECT id FROM usuario WHERE email = 'generador2@demo.local');
    v_gen3       BIGINT := (SELECT id FROM usuario WHERE email = 'generador3@demo.local');
    v_org1       BIGINT := (SELECT id FROM organizacion WHERE nombre = 'Facultad de Ingeniería (demo)');
    v_org2       BIGINT := (SELECT id FROM organizacion WHERE nombre = 'Facultad de Ciencias (demo)');
    v_org3       BIGINT := (SELECT id FROM organizacion WHERE nombre = 'Dirección Administrativa (demo)');
    v_norte      BIGINT := (SELECT id FROM centro WHERE nombre = 'Acopio Campus Norte');
    v_sur        BIGINT := (SELECT id FROM centro WHERE nombre = 'Acopio Campus Sur');
    v_taller     BIGINT := (SELECT id FROM centro WHERE nombre = 'Taller de Reacondicionamiento');
    v_reciclaje  BIGINT := (SELECT id FROM centro WHERE nombre = 'Planta de Reciclaje Verde Andino');
    v_disp       BIGINT := (SELECT id FROM centro WHERE nombre = 'Disposición Controlada Demo');
    v_fundacion  BIGINT := (SELECT id FROM centro WHERE nombre = 'Fundación Tecnología para Todos');
    v_lote1      BIGINT;
    v_lote2      BIGINT;
    v_lote3      BIGINT;
    v_lote       BIGINT;
    v_org        BIGINT;
    v_gen        BIGINT;
    v_centro     BIGINT;
    v_id         BIGINT;
    v_clas       SMALLINT;
    v_evid       BIGINT;
    i            INT;
BEGIN
    INSERT INTO lote (codigo, organizacion_generadora_id, creado_por) VALUES ('LOT-0001', v_org1, v_gen1) RETURNING id INTO v_lote1;
    INSERT INTO lote (codigo, organizacion_generadora_id, creado_por) VALUES ('LOT-0002', v_org2, v_gen2) RETURNING id INTO v_lote2;
    INSERT INTO lote (codigo, organizacion_generadora_id, creado_por) VALUES ('LOT-0003', v_org3, v_gen3) RETURNING id INTO v_lote3;

    INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id, estado) VALUES
        ('RECOLECCION', v_lote1, v_gen1, v_norte, 'RECIBIDA'),
        ('ENTREGA',     v_lote2, v_gen2, v_sur,   'RECIBIDA'),
        ('RECOLECCION', v_lote3, v_gen3, v_norte, 'PENDIENTE');

    INSERT INTO recepcion (solicitud_id, lote_id, centro_id, operador_id, observaciones) VALUES
        ((SELECT id FROM solicitud_recoleccion WHERE lote_id = v_lote1), v_lote1, v_norte, v_operador, 'Recepción conforme'),
        ((SELECT id FROM solicitud_recoleccion WHERE lote_id = v_lote2), v_lote2, v_sur,   v_operador, 'Recepción conforme');

    FOR i IN 1..15 LOOP
        IF i <= 6 THEN
            v_lote := v_lote1; v_org := v_org1; v_gen := v_gen1; v_centro := v_norte;
        ELSIF i <= 11 THEN
            v_lote := v_lote2; v_org := v_org2; v_gen := v_gen2; v_centro := v_sur;
        ELSE
            v_lote := v_lote3; v_org := v_org3; v_gen := v_gen3; v_centro := NULL;
        END IF;

        INSERT INTO dispositivo (numero_serie, categoria_id, marca_id, modelo, lote_id,
                                 organizacion_generadora_id, peso_kg)
        VALUES ('SN-DEMO-' || lpad(i::text, 4, '0'),
                ((i - 1) % 7) + 1,
                ((i - 1) % 4) + 1,
                'Modelo-' || i,
                v_lote, v_org,
                round((1.5 + (i % 5) * 2.5)::numeric, 2))
        RETURNING id INTO v_id;

        INSERT INTO historial_estado (dispositivo_id, estado_anterior_id, estado_nuevo_id, usuario_id, cambiado_en, nota)
        VALUES (v_id, NULL, 1, v_gen, clock_timestamp(), 'Registro inicial');

        IF i <= 11 THEN
            -- Recolección
            UPDATE dispositivo SET centro_actual_id = v_centro WHERE id = v_id;
            PERFORM fn_cambiar_estado(v_id, 'RECOLECTADO', v_operador, 'Recibido en centro');

            -- Evaluación técnica: la clasificación rota 1..4 (reutilizable, reparable, reciclable, no recuperable)
            v_clas := ((i - 1) % 4) + 1;
            INSERT INTO evaluacion_tecnica (dispositivo_id, tecnico_id, clasificacion_id, observaciones)
            VALUES (v_id, v_tecnico, v_clas, 'Evaluación demo');
            UPDATE dispositivo SET clasificacion_id = v_clas WHERE id = v_id;
            PERFORM fn_cambiar_estado(v_id, 'EVALUADO', v_tecnico, 'Evaluación técnica registrada');

            -- Ruta de tratamiento según clasificación
            IF v_clas IN (1, 2) THEN
                PERFORM fn_cambiar_estado(v_id, 'REACONDICIONAMIENTO', v_coord, 'Enviado a taller');
            ELSIF v_clas = 3 THEN
                PERFORM fn_cambiar_estado(v_id, 'RECICLAJE', v_coord, 'Enviado a reciclaje');
            ELSE
                PERFORM fn_cambiar_estado(v_id, 'DISPOSICION', v_coord, 'Enviado a disposición controlada');
            END IF;

            -- Los dispositivos 1 a 4 completan el ciclo y cierran la trazabilidad (RN-08)
            IF i <= 4 THEN
                IF v_clas IN (1, 2) THEN
                    PERFORM fn_cambiar_estado(v_id, 'ASIGNADO', v_coord, 'Asignado a beneficiario');
                    v_centro := v_fundacion;
                ELSIF v_clas = 3 THEN
                    PERFORM fn_cambiar_estado(v_id, 'VALORIZADO', v_coord, 'Material valorizado');
                    v_centro := v_reciclaje;
                ELSE
                    v_centro := v_disp;
                END IF;

                INSERT INTO evidencia (dispositivo_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
                VALUES (v_id, 'FOTO', 'CIERRE', 'evidencias/dispositivo-' || v_id || '/cierre.jpg', 'cierre.jpg', v_coord)
                RETURNING id INTO v_evid;

                PERFORM fn_cambiar_estado(v_id, 'CERRADO', v_coord, 'Trazabilidad cerrada');
                UPDATE dispositivo SET centro_actual_id = v_centro WHERE id = v_id;

                INSERT INTO cierre_trazabilidad (dispositivo_id, centro_destino_id, tipo_destino,
                                                 fecha_confirmacion, confirmado_por, evidencia_id)
                VALUES (v_id, v_centro,
                        CASE WHEN v_clas IN (1, 2) THEN 'REACONDICIONADO_ASIGNADO'
                             WHEN v_clas = 3       THEN 'RECICLADO'
                             ELSE 'DISPOSICION' END,
                        clock_timestamp(), v_coord, v_evid);
            END IF;
        END IF;
    END LOOP;
END
$$;
