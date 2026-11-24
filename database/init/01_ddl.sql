-- =====================================================================
-- EcoRAEE Cloud - 01_ddl.sql
-- Esquema relacional (PostgreSQL 16). Solo estructura, claves y restricciones.
-- Los índices de optimización (RF-BD-06) se crean aparte, después de medir.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Catálogos
-- ---------------------------------------------------------------------
CREATE TABLE rol (
    id      SMALLINT     PRIMARY KEY,
    codigo  VARCHAR(40)  NOT NULL UNIQUE,
    nombre  VARCHAR(80)  NOT NULL
);

CREATE TABLE tipo_centro (
    id      SMALLINT     PRIMARY KEY,
    codigo  VARCHAR(40)  NOT NULL UNIQUE,
    nombre  VARCHAR(80)  NOT NULL
);

CREATE TABLE categoria_dispositivo (
    id      SMALLINT     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre  VARCHAR(60)  NOT NULL UNIQUE
);

CREATE TABLE marca (
    id      SMALLINT     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre  VARCHAR(60)  NOT NULL UNIQUE
);

-- Clasificación técnica. "es_asignable_beneficiario" lleva la regla RN-04 como dato.
CREATE TABLE clasificacion (
    id                        SMALLINT     PRIMARY KEY,
    codigo                    VARCHAR(40)  NOT NULL UNIQUE,
    nombre                    VARCHAR(80)  NOT NULL,
    es_asignable_beneficiario BOOLEAN      NOT NULL
);

-- Estados del ciclo de trazabilidad (Figura 4 / Apéndice A.4 del proyecto).
CREATE TABLE estado (
    id        SMALLINT     PRIMARY KEY,
    codigo    VARCHAR(40)  NOT NULL UNIQUE,
    nombre    VARCHAR(80)  NOT NULL,
    es_final  BOOLEAN      NOT NULL DEFAULT FALSE
);

-- Relación T ⊆ Estado × Estado: transiciones permitidas (enlaza con Matemática Discreta).
CREATE TABLE transicion_estado (
    estado_origen_id   SMALLINT NOT NULL REFERENCES estado(id),
    estado_destino_id  SMALLINT NOT NULL REFERENCES estado(id),
    PRIMARY KEY (estado_origen_id, estado_destino_id),
    CONSTRAINT ck_transicion_distinta CHECK (estado_origen_id <> estado_destino_id)
);

-- ---------------------------------------------------------------------
-- 2. Actores
-- ---------------------------------------------------------------------
CREATE TABLE organizacion (
    id      BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre  VARCHAR(120) NOT NULL UNIQUE,
    tipo    VARCHAR(30)  NOT NULL,
    CONSTRAINT ck_organizacion_tipo CHECK (tipo IN
        ('ADMINISTRACION','GENERADOR','OPERADORA','GESTOR','BENEFICIARIA'))
);

CREATE TABLE usuario (
    id               BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organizacion_id  BIGINT       NOT NULL REFERENCES organizacion(id),
    rol_id           SMALLINT     NOT NULL REFERENCES rol(id),
    nombre_completo  VARCHAR(120) NOT NULL,
    email            VARCHAR(120) NOT NULL UNIQUE,
    password_hash    VARCHAR(255) NOT NULL,
    activo           BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Los centros son los nodos V de la red G = (V, E) del módulo matemático.
CREATE TABLE centro (
    id                    BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organizacion_id       BIGINT        NOT NULL REFERENCES organizacion(id),
    tipo_centro_id        SMALLINT      NOT NULL REFERENCES tipo_centro(id),
    nombre                VARCHAR(120)  NOT NULL UNIQUE,
    capacidad_kg_periodo  NUMERIC(12,2) NOT NULL DEFAULT 0,
    activo                BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_centro_capacidad CHECK (capacidad_kg_periodo >= 0)
);

-- ---------------------------------------------------------------------
-- 3. Dispositivos y lotes
-- ---------------------------------------------------------------------
CREATE TABLE lote (
    id                        BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo                    VARCHAR(30)  NOT NULL UNIQUE,
    organizacion_generadora_id BIGINT      NOT NULL REFERENCES organizacion(id),
    creado_por                BIGINT       NOT NULL REFERENCES usuario(id),
    creado_en                 TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE dispositivo (
    id                         BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo_unico               UUID          NOT NULL UNIQUE DEFAULT gen_random_uuid(),  -- RN-01
    numero_serie               VARCHAR(80),
    categoria_id               SMALLINT      NOT NULL REFERENCES categoria_dispositivo(id),
    marca_id                   SMALLINT      NOT NULL REFERENCES marca(id),
    modelo                     VARCHAR(80),
    lote_id                    BIGINT        REFERENCES lote(id),
    organizacion_generadora_id BIGINT        NOT NULL REFERENCES organizacion(id),
    peso_kg                    NUMERIC(8,2)  NOT NULL,
    estado_id                  SMALLINT      NOT NULL DEFAULT 1 REFERENCES estado(id),
    clasificacion_id           SMALLINT      REFERENCES clasificacion(id),
    centro_actual_id           BIGINT        REFERENCES centro(id),
    creado_en                  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_dispositivo_peso CHECK (peso_kg > 0)
);
-- Evita duplicar un mismo equipo físico (CP-02).
CREATE UNIQUE INDEX uq_dispositivo_marca_serie
    ON dispositivo (marca_id, numero_serie) WHERE numero_serie IS NOT NULL;

-- ---------------------------------------------------------------------
-- 4. Proceso: solicitud, recepción, evaluación, historial
-- ---------------------------------------------------------------------
CREATE TABLE solicitud_recoleccion (
    id                 BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo               VARCHAR(15)  NOT NULL,
    lote_id            BIGINT       NOT NULL REFERENCES lote(id),
    solicitante_id     BIGINT       NOT NULL REFERENCES usuario(id),
    centro_destino_id  BIGINT       NOT NULL REFERENCES centro(id),
    estado             VARCHAR(15)  NOT NULL DEFAULT 'PENDIENTE',
    observaciones      TEXT,
    creada_en          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_solicitud_tipo   CHECK (tipo   IN ('RECOLECCION','ENTREGA')),
    CONSTRAINT ck_solicitud_estado CHECK (estado IN ('PENDIENTE','PROGRAMADA','RECIBIDA','CANCELADA'))
);

CREATE TABLE recepcion (
    id            BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    solicitud_id  BIGINT       REFERENCES solicitud_recoleccion(id),
    lote_id       BIGINT       NOT NULL UNIQUE REFERENCES lote(id),   -- un lote se recibe una sola vez
    centro_id     BIGINT       NOT NULL REFERENCES centro(id),
    operador_id   BIGINT       NOT NULL REFERENCES usuario(id),
    recibida_en   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    observaciones TEXT
);

-- RN-02 (solo un técnico autorizado evalúa) se exigirá con un trigger en 05_reglas.sql.
CREATE TABLE evaluacion_tecnica (
    id                BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dispositivo_id    BIGINT       NOT NULL REFERENCES dispositivo(id),
    tecnico_id        BIGINT       NOT NULL REFERENCES usuario(id),
    clasificacion_id  SMALLINT     NOT NULL REFERENCES clasificacion(id),
    observaciones     TEXT,
    evaluada_en       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- RN-01: historial de estados de cada dispositivo.
CREATE TABLE historial_estado (
    id                  BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dispositivo_id      BIGINT       NOT NULL REFERENCES dispositivo(id),
    estado_anterior_id  SMALLINT     REFERENCES estado(id),
    estado_nuevo_id     SMALLINT     NOT NULL REFERENCES estado(id),
    usuario_id          BIGINT       NOT NULL REFERENCES usuario(id),
    cambiado_en         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    nota                TEXT
);

-- ---------------------------------------------------------------------
-- 5. Transferencias, evidencias y cierre
-- ---------------------------------------------------------------------
CREATE TABLE transferencia (
    id                 BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    centro_origen_id   BIGINT       NOT NULL REFERENCES centro(id),
    centro_destino_id  BIGINT       NOT NULL REFERENCES centro(id),
    responsable_id     BIGINT       NOT NULL REFERENCES usuario(id),
    estado             VARCHAR(12)  NOT NULL DEFAULT 'PENDIENTE',
    creada_en          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    cerrada_en         TIMESTAMPTZ,
    CONSTRAINT ck_transferencia_estado  CHECK (estado IN ('PENDIENTE','CERRADA','ANULADA')),
    CONSTRAINT ck_transferencia_centros CHECK (centro_origen_id <> centro_destino_id),
    CONSTRAINT ck_transferencia_cierre  CHECK (estado <> 'CERRADA' OR cerrada_en IS NOT NULL)  -- RN-03
);

CREATE TABLE transferencia_detalle (
    transferencia_id  BIGINT NOT NULL REFERENCES transferencia(id),
    dispositivo_id    BIGINT NOT NULL REFERENCES dispositivo(id),
    PRIMARY KEY (transferencia_id, dispositivo_id)
);

-- RN-07: la evidencia guarda solo la clave del objeto en S3; el acceso se controla por rol y propósito.
CREATE TABLE evidencia (
    id                BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dispositivo_id    BIGINT        REFERENCES dispositivo(id),
    transferencia_id  BIGINT        REFERENCES transferencia(id),
    tipo              VARCHAR(15)   NOT NULL,
    proposito         VARCHAR(15)   NOT NULL,
    clave_s3          VARCHAR(300)  NOT NULL UNIQUE,
    nombre_archivo    VARCHAR(150)  NOT NULL,
    subida_por        BIGINT        NOT NULL REFERENCES usuario(id),
    subida_en         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_evidencia_tipo      CHECK (tipo      IN ('FOTO','DOCUMENTO','ACTA')),
    CONSTRAINT ck_evidencia_proposito CHECK (proposito IN ('RECEPCION','EVALUACION','TRANSFERENCIA','CIERRE')),
    CONSTRAINT ck_evidencia_asociada  CHECK (dispositivo_id IS NOT NULL OR transferencia_id IS NOT NULL)
);

-- RN-08: el cierre exige destino final, fecha de confirmación y evidencia.
CREATE TABLE cierre_trazabilidad (
    dispositivo_id      BIGINT       PRIMARY KEY REFERENCES dispositivo(id),
    centro_destino_id   BIGINT       NOT NULL REFERENCES centro(id),
    tipo_destino        VARCHAR(30)  NOT NULL,
    fecha_confirmacion  TIMESTAMPTZ  NOT NULL,
    confirmado_por      BIGINT       NOT NULL REFERENCES usuario(id),
    evidencia_id        BIGINT       NOT NULL REFERENCES evidencia(id),
    CONSTRAINT ck_cierre_tipo_destino CHECK (tipo_destino IN
        ('REACONDICIONADO_ASIGNADO','RECICLADO','DISPOSICION'))
);

-- ---------------------------------------------------------------------
-- 6. Red de flujo (insumo del módulo matemático)
-- ---------------------------------------------------------------------
CREATE TABLE escenario_red (
    id           BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre       VARCHAR(80)   NOT NULL UNIQUE,
    descripcion  TEXT,
    unidad       VARCHAR(10)   NOT NULL DEFAULT 'KG',
    periodo      VARCHAR(40),
    creado_en    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_escenario_unidad CHECK (unidad IN ('KG','UNIDADES'))
);

-- Arista (u,v) con capacidad c(u,v) dentro de un escenario.
CREATE TABLE arista_red (
    id                 BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    escenario_id       BIGINT        NOT NULL REFERENCES escenario_red(id),
    centro_origen_id   BIGINT        NOT NULL REFERENCES centro(id),
    centro_destino_id  BIGINT        NOT NULL REFERENCES centro(id),
    capacidad          NUMERIC(12,2) NOT NULL,
    CONSTRAINT ck_arista_capacidad CHECK (capacidad >= 0),
    CONSTRAINT ck_arista_distinta  CHECK (centro_origen_id <> centro_destino_id),
    CONSTRAINT uq_arista UNIQUE (escenario_id, centro_origen_id, centro_destino_id)
);

CREATE TABLE resultado_flujo (
    id            BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    escenario_id  BIGINT        NOT NULL REFERENCES escenario_red(id),
    algoritmo     VARCHAR(40)   NOT NULL,
    flujo_maximo  NUMERIC(12,2) NOT NULL,
    ejecutado_por BIGINT        REFERENCES usuario(id),
    ejecutado_en  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_resultado_flujo CHECK (flujo_maximo >= 0)
);

CREATE TABLE resultado_flujo_arista (
    resultado_id     BIGINT        NOT NULL REFERENCES resultado_flujo(id),
    arista_id        BIGINT        NOT NULL REFERENCES arista_red(id),
    flujo            NUMERIC(12,2) NOT NULL,
    saturada         BOOLEAN       NOT NULL DEFAULT FALSE,
    en_corte_minimo  BOOLEAN       NOT NULL DEFAULT FALSE,
    PRIMARY KEY (resultado_id, arista_id),
    CONSTRAINT ck_flujo_no_negativo CHECK (flujo >= 0)
);

-- ---------------------------------------------------------------------
-- 7. Auditoría
-- ---------------------------------------------------------------------
CREATE TABLE auditoria (
    id                BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tabla             VARCHAR(60)  NOT NULL,
    registro_id       VARCHAR(40)  NOT NULL,
    accion            VARCHAR(10)  NOT NULL,
    usuario_id        BIGINT       REFERENCES usuario(id),
    datos_anteriores  JSONB,
    datos_nuevos      JSONB,
    ocurrido_en       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_auditoria_accion CHECK (accion IN ('INSERT','UPDATE','DELETE'))
);
