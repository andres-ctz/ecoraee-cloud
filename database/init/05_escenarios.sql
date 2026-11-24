-- =====================================================================
-- EcoRAEE Cloud - 05_escenarios.sql
-- Escenarios adicionales de la red (RF-MD-05). Se derivan del "Escenario base".
-- En una base ya creada: docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/05_escenarios.sql
-- =====================================================================
INSERT INTO escenario_red (nombre, descripcion, unidad, periodo) VALUES
    ('Escenario ampliado', 'Se amplían las capacidades que saturan el escenario base', 'KG', 'mensual'),
    ('Falla del taller',   'El taller de reacondicionamiento queda fuera de servicio',   'KG', 'mensual');

INSERT INTO arista_red (escenario_id, centro_origen_id, centro_destino_id, capacidad)
SELECT (SELECT id FROM escenario_red WHERE nombre = 'Escenario ampliado'),
       a.centro_origen_id, a.centro_destino_id,
       CASE WHEN co.nombre = 'Taller de Reacondicionamiento' AND cd.nombre = 'Fundación Tecnología para Todos' THEN 50
            WHEN co.nombre = 'Taller de Reacondicionamiento' AND cd.nombre = 'Escuela Rural Los Pinos'        THEN 40
            WHEN co.nombre = 'Planta de Reciclaje Verde Andino' AND cd.nombre = 'Disposición Controlada Demo'  THEN 60
            ELSE a.capacidad END
  FROM arista_red a
  JOIN centro co ON co.id = a.centro_origen_id
  JOIN centro cd ON cd.id = a.centro_destino_id
 WHERE a.escenario_id = (SELECT id FROM escenario_red WHERE nombre = 'Escenario base');

INSERT INTO arista_red (escenario_id, centro_origen_id, centro_destino_id, capacidad)
SELECT (SELECT id FROM escenario_red WHERE nombre = 'Falla del taller'),
       a.centro_origen_id, a.centro_destino_id, a.capacidad
  FROM arista_red a
  JOIN centro co ON co.id = a.centro_origen_id
  JOIN centro cd ON cd.id = a.centro_destino_id
 WHERE a.escenario_id = (SELECT id FROM escenario_red WHERE nombre = 'Escenario base')
   AND co.nombre <> 'Taller de Reacondicionamiento' AND cd.nombre <> 'Taller de Reacondicionamiento';
