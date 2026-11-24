-- =====================================================================
-- EcoRAEE Cloud - 02_catalogos.sql
-- Datos de referencia (no son datos personales).
-- =====================================================================

INSERT INTO rol (id, codigo, nombre) VALUES
    (1, 'GENERADOR',             'Generador'),
    (2, 'OPERADOR_CENTRO',       'Operador de centro'),
    (3, 'TECNICO_EVALUADOR',     'Técnico evaluador'),
    (4, 'COORDINADOR_LOGISTICO', 'Coordinador logístico'),
    (5, 'REACONDICIONADOR',      'Reacondicionador/reciclador'),
    (6, 'ENTIDAD_BENEFICIARIA',  'Entidad beneficiaria'),
    (7, 'ADMINISTRADOR',         'Administrador'),
    (8, 'COMITE_ARQUITECTURA',   'Comité de arquitectura');

INSERT INTO tipo_centro (id, codigo, nombre) VALUES
    (1, 'ACOPIO',            'Centro de acopio'),
    (2, 'REACONDICIONAMIENTO','Centro de reacondicionamiento'),
    (3, 'RECICLAJE',         'Gestor de reciclaje'),
    (4, 'DISPOSICION',       'Disposición controlada'),
    (5, 'BENEFICIARIO',      'Entidad beneficiaria');

-- RN-04: "NO_RECUPERABLE" no es asignable a un beneficiario.
INSERT INTO clasificacion (id, codigo, nombre, es_asignable_beneficiario) VALUES
    (1, 'REUTILIZABLE',    'Reutilizable',    TRUE),
    (2, 'REPARABLE',       'Reparable',       TRUE),
    (3, 'RECICLABLE',      'Reciclable',      FALSE),
    (4, 'NO_RECUPERABLE',  'No recuperable',  FALSE);

INSERT INTO estado (id, codigo, nombre, es_final) VALUES
    (1, 'REGISTRADO',          'Registrado',            FALSE),
    (2, 'RECOLECTADO',         'Recolectado',           FALSE),
    (3, 'EVALUADO',            'Evaluado',              FALSE),
    (4, 'REACONDICIONAMIENTO', 'En reacondicionamiento',FALSE),
    (5, 'ASIGNADO',            'Asignado a beneficiario',FALSE),
    (6, 'RECICLAJE',           'En reciclaje',          FALSE),
    (7, 'VALORIZADO',          'Valorizado',            FALSE),
    (8, 'DISPOSICION',         'En disposición controlada', FALSE),
    (9, 'CERRADO',             'Trazabilidad cerrada',  TRUE);

-- Relación T de transiciones permitidas (Apéndice A.4).
INSERT INTO transicion_estado (estado_origen_id, estado_destino_id) VALUES
    (1, 2),  -- Registrado -> Recolectado
    (2, 3),  -- Recolectado -> Evaluado
    (3, 4),  -- Evaluado -> Reacondicionamiento
    (3, 6),  -- Evaluado -> Reciclaje
    (3, 8),  -- Evaluado -> Disposición
    (4, 5),  -- Reacondicionamiento -> Asignado
    (6, 7),  -- Reciclaje -> Valorizado
    (5, 9),  -- Asignado -> Cerrado
    (7, 9),  -- Valorizado -> Cerrado
    (8, 9);  -- Disposición -> Cerrado

INSERT INTO categoria_dispositivo (nombre) VALUES
    ('Laptop'), ('Computadora de escritorio'), ('Monitor'),
    ('Impresora'), ('Teléfono móvil'), ('Tablet'), ('Equipo de red');

INSERT INTO marca (nombre) VALUES
    ('Marca Alfa'), ('Marca Beta'), ('Marca Gamma'), ('Marca Delta');
