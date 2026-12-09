# Diccionario de datos

Generado a partir del esquema real de la base (`information_schema` y `pg_constraint`), así que
coincide con lo que crean los scripts de `database/init/`. Convenciones: **PK** clave primaria,
**FK→t** clave foránea hacia la tabla t, **UQ** valor único, **NN** obligatorio (NOT NULL).
Las columnas `id` de tipo bigint se generan como identidad (`GENERATED ALWAYS AS IDENTITY`) salvo
en los catálogos, cuyos identificadores son fijos.

Total: **25 tablas** y **139 columnas**.

| Tabla | Tipo | Propósito |
|---|---|---|
| [`organizacion`](#organizacion) | Catálogo | Organizaciones sintéticas del ecosistema (generadoras, operadora, gestores, beneficiarias). |
| [`rol`](#rol) | Catálogo | Perfiles de acceso del sistema (8 roles). |
| [`usuario`](#usuario) | Maestra | Cuentas de acceso; contraseña solo como hash bcrypt. |
| [`tipo_centro`](#tipo_centro) | Catálogo | Tipos de nodo de la red: acopio, reacondicionamiento, reciclaje, disposición, beneficiario. |
| [`centro`](#centro) | Maestra | Centros físicos de la red, con su capacidad por periodo. |
| [`categoria_dispositivo`](#categoria_dispositivo) | Catálogo | Categorías de equipo electrónico. |
| [`marca`](#marca) | Catálogo | Marcas de equipos. |
| [`estado`](#estado) | Catálogo | Estados del ciclo de trazabilidad. |
| [`transicion_estado`](#transicion_estado) | Catálogo | Relación δ de transiciones permitidas entre estados. |
| [`clasificacion`](#clasificacion) | Catálogo | Clasificación técnica; indica si es asignable a un beneficiario (RN-04). |
| [`lote`](#lote) | Transaccional | Agrupa los equipos que entrega un generador. |
| [`dispositivo`](#dispositivo) | Transaccional | Equipo individual con su estado, clasificación y centro actual. |
| [`solicitud_recoleccion`](#solicitud_recoleccion) | Transaccional | Pedido de recolección o aviso de entrega de un lote (RN-09). |
| [`recepcion`](#recepcion) | Transaccional | Recepción de un lote en un centro de acopio (una por lote). |
| [`evaluacion_tecnica`](#evaluacion_tecnica) | Transaccional | Evaluaciones del técnico; la última fija la clasificación (RN-02). |
| [`historial_estado`](#historial_estado) | Histórica | Cada cambio de estado de un dispositivo (RN-01). |
| [`transferencia`](#transferencia) | Transaccional | Movimiento de equipos entre dos centros (RN-03, RN-05, RN-06). |
| [`transferencia_detalle`](#transferencia_detalle) | Transaccional | Equipos incluidos en cada transferencia (N:M). |
| [`evidencia`](#evidencia) | Transaccional | Metadatos de fotos, documentos y actas; el archivo vive en S3 o en disco local (RN-07). |
| [`cierre_trazabilidad`](#cierre_trazabilidad) | Transaccional | Cierre del ciclo de un dispositivo: destino final, fecha y evidencia (RN-08). |
| [`escenario_red`](#escenario_red) | Maestra | Escenarios de capacidad de la red para el modelo de flujo. |
| [`arista_red`](#arista_red) | Maestra | Conexiones dirigidas con capacidad de cada escenario. |
| [`resultado_flujo`](#resultado_flujo) | Histórica | Cada ejecución del algoritmo de flujo máximo. |
| [`resultado_flujo_arista`](#resultado_flujo_arista) | Histórica | Flujo, saturación y pertenencia al corte mínimo por arista. |
| [`auditoria`](#auditoria) | Histórica | Bitácora automática de INSERT/UPDATE/DELETE con datos antes y después. |

## organizacion

Organizaciones sintéticas del ecosistema (generadoras, operadora, gestores, beneficiarias).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `nombre` | varchar(120) | sí |  | UQ |
| `tipo` | varchar(30) | sí |  |  |

Restricciones CHECK:

- `ck_organizacion_tipo`: `CHECK (((tipo) = ANY ((['ADMINISTRACION', 'GENERADOR', 'OPERADORA', 'GESTOR', 'BENEFICIARIA']))))`

## rol

Perfiles de acceso del sistema (8 roles).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | smallint | sí |  | PK |
| `codigo` | varchar(40) | sí |  | UQ |
| `nombre` | varchar(80) | sí |  |  |

## usuario

Cuentas de acceso; contraseña solo como hash bcrypt.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `organizacion_id` | bigint | sí |  | FK→organizacion |
| `rol_id` | smallint | sí |  | FK→rol |
| `nombre_completo` | varchar(120) | sí |  |  |
| `email` | varchar(120) | sí |  | UQ |
| `password_hash` | varchar(255) | sí |  |  |
| `activo` | boolean | sí | true |  |
| `creado_en` | timestamptz | sí | now() |  |

## tipo_centro

Tipos de nodo de la red: acopio, reacondicionamiento, reciclaje, disposición, beneficiario.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | smallint | sí |  | PK |
| `codigo` | varchar(40) | sí |  | UQ |
| `nombre` | varchar(80) | sí |  |  |

## centro

Centros físicos de la red, con su capacidad por periodo.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `organizacion_id` | bigint | sí |  | FK→organizacion |
| `tipo_centro_id` | smallint | sí |  | FK→tipo_centro |
| `nombre` | varchar(120) | sí |  | UQ |
| `capacidad_kg_periodo` | numeric(12,2) | sí | 0 |  |
| `activo` | boolean | sí | true |  |

Restricciones CHECK:

- `ck_centro_capacidad`: `CHECK ((capacidad_kg_periodo >= (0)))`

## categoria_dispositivo

Categorías de equipo electrónico.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | smallint | sí |  | PK |
| `nombre` | varchar(60) | sí |  | UQ |

## marca

Marcas de equipos.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | smallint | sí |  | PK |
| `nombre` | varchar(60) | sí |  | UQ |

## estado

Estados del ciclo de trazabilidad.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | smallint | sí |  | PK |
| `codigo` | varchar(40) | sí |  | UQ |
| `nombre` | varchar(80) | sí |  |  |
| `es_final` | boolean | sí | false |  |

## transicion_estado

Relación δ de transiciones permitidas entre estados.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `estado_origen_id` | smallint | sí |  | PK FK→estado |
| `estado_destino_id` | smallint | sí |  | PK FK→estado |

Restricciones CHECK:

- `ck_transicion_distinta`: `CHECK ((estado_origen_id <> estado_destino_id))`

## clasificacion

Clasificación técnica; indica si es asignable a un beneficiario (RN-04).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | smallint | sí |  | PK |
| `codigo` | varchar(40) | sí |  | UQ |
| `nombre` | varchar(80) | sí |  |  |
| `es_asignable_beneficiario` | boolean | sí |  |  |

## lote

Agrupa los equipos que entrega un generador.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `codigo` | varchar(30) | sí |  | UQ |
| `organizacion_generadora_id` | bigint | sí |  | FK→organizacion |
| `creado_por` | bigint | sí |  | FK→usuario |
| `creado_en` | timestamptz | sí | now() |  |

## dispositivo

Equipo individual con su estado, clasificación y centro actual.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `codigo_unico` | uuid | sí | gen_random_uuid() | UQ |
| `numero_serie` | varchar(80) |  |  |  |
| `categoria_id` | smallint | sí |  | FK→categoria_dispositivo |
| `marca_id` | smallint | sí |  | FK→marca |
| `modelo` | varchar(80) |  |  |  |
| `lote_id` | bigint |  |  | FK→lote |
| `organizacion_generadora_id` | bigint | sí |  | FK→organizacion |
| `peso_kg` | numeric(8,2) | sí |  |  |
| `estado_id` | smallint | sí | 1 | FK→estado |
| `clasificacion_id` | smallint |  |  | FK→clasificacion |
| `centro_actual_id` | bigint |  |  | FK→centro |
| `creado_en` | timestamptz | sí | now() |  |

Restricciones CHECK:

- `ck_dispositivo_peso`: `CHECK ((peso_kg > (0)))`

## solicitud_recoleccion

Pedido de recolección o aviso de entrega de un lote (RN-09).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `tipo` | varchar(15) | sí |  |  |
| `lote_id` | bigint | sí |  | FK→lote |
| `solicitante_id` | bigint | sí |  | FK→usuario |
| `centro_destino_id` | bigint | sí |  | FK→centro |
| `estado` | varchar(15) | sí | 'PENDIENTE' |  |
| `observaciones` | text |  |  |  |
| `creada_en` | timestamptz | sí | now() |  |
| `fecha_programada` | timestamptz |  |  |  |
| `actualizada_en` | timestamptz |  |  |  |

Restricciones CHECK:

- `ck_solicitud_estado`: `CHECK (((estado) = ANY ((['PENDIENTE', 'PROGRAMADA', 'RECIBIDA', 'CANCELADA']))))`
- `ck_solicitud_tipo`: `CHECK (((tipo) = ANY ((['RECOLECCION', 'ENTREGA']))))`

## recepcion

Recepción de un lote en un centro de acopio (una por lote).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `solicitud_id` | bigint |  |  | FK→solicitud_recoleccion |
| `lote_id` | bigint | sí |  | UQ FK→lote |
| `centro_id` | bigint | sí |  | FK→centro |
| `operador_id` | bigint | sí |  | FK→usuario |
| `recibida_en` | timestamptz | sí | now() |  |
| `observaciones` | text |  |  |  |

## evaluacion_tecnica

Evaluaciones del técnico; la última fija la clasificación (RN-02).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `dispositivo_id` | bigint | sí |  | FK→dispositivo |
| `tecnico_id` | bigint | sí |  | FK→usuario |
| `clasificacion_id` | smallint | sí |  | FK→clasificacion |
| `observaciones` | text |  |  |  |
| `evaluada_en` | timestamptz | sí | now() |  |

## historial_estado

Cada cambio de estado de un dispositivo (RN-01).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `dispositivo_id` | bigint | sí |  | FK→dispositivo |
| `estado_anterior_id` | smallint |  |  | FK→estado |
| `estado_nuevo_id` | smallint | sí |  | FK→estado |
| `usuario_id` | bigint | sí |  | FK→usuario |
| `cambiado_en` | timestamptz | sí | now() |  |
| `nota` | text |  |  |  |

## transferencia

Movimiento de equipos entre dos centros (RN-03, RN-05, RN-06).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `centro_origen_id` | bigint | sí |  | FK→centro |
| `centro_destino_id` | bigint | sí |  | FK→centro |
| `responsable_id` | bigint | sí |  | FK→usuario |
| `estado` | varchar(12) | sí | 'PENDIENTE' |  |
| `creada_en` | timestamptz | sí | now() |  |
| `cerrada_en` | timestamptz |  |  |  |

Restricciones CHECK:

- `ck_transferencia_centros`: `CHECK ((centro_origen_id <> centro_destino_id))`
- `ck_transferencia_cierre`: `CHECK ((((estado) <> 'CERRADA') OR (cerrada_en IS NOT NULL)))`
- `ck_transferencia_estado`: `CHECK (((estado) = ANY ((['PENDIENTE', 'CERRADA', 'ANULADA']))))`

## transferencia_detalle

Equipos incluidos en cada transferencia (N:M).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `transferencia_id` | bigint | sí |  | PK FK→transferencia |
| `dispositivo_id` | bigint | sí |  | PK FK→dispositivo |

## evidencia

Metadatos de fotos, documentos y actas; el archivo vive en S3 o en disco local (RN-07).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `dispositivo_id` | bigint |  |  | FK→dispositivo |
| `transferencia_id` | bigint |  |  | FK→transferencia |
| `tipo` | varchar(15) | sí |  |  |
| `proposito` | varchar(15) | sí |  |  |
| `clave_s3` | varchar(300) | sí |  | UQ |
| `nombre_archivo` | varchar(150) | sí |  |  |
| `subida_por` | bigint | sí |  | FK→usuario |
| `subida_en` | timestamptz | sí | now() |  |

Restricciones CHECK:

- `ck_evidencia_asociada`: `CHECK (((dispositivo_id IS NOT NULL) OR (transferencia_id IS NOT NULL)))`
- `ck_evidencia_proposito`: `CHECK (((proposito) = ANY ((['RECEPCION', 'EVALUACION', 'TRANSFERENCIA', 'CIERRE']))))`
- `ck_evidencia_tipo`: `CHECK (((tipo) = ANY ((['FOTO', 'DOCUMENTO', 'ACTA']))))`

## cierre_trazabilidad

Cierre del ciclo de un dispositivo: destino final, fecha y evidencia (RN-08).

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `dispositivo_id` | bigint | sí |  | PK FK→dispositivo |
| `centro_destino_id` | bigint | sí |  | FK→centro |
| `tipo_destino` | varchar(30) | sí |  |  |
| `fecha_confirmacion` | timestamptz | sí |  |  |
| `confirmado_por` | bigint | sí |  | FK→usuario |
| `evidencia_id` | bigint | sí |  | FK→evidencia |

Restricciones CHECK:

- `ck_cierre_tipo_destino`: `CHECK (((tipo_destino) = ANY ((['REACONDICIONADO_ASIGNADO', 'RECICLADO', 'DISPOSICION']))))`

## escenario_red

Escenarios de capacidad de la red para el modelo de flujo.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `nombre` | varchar(80) | sí |  | UQ |
| `descripcion` | text |  |  |  |
| `unidad` | varchar(10) | sí | 'KG' |  |
| `periodo` | varchar(40) |  |  |  |
| `creado_en` | timestamptz | sí | now() |  |

Restricciones CHECK:

- `ck_escenario_unidad`: `CHECK (((unidad) = ANY ((['KG', 'UNIDADES']))))`

## arista_red

Conexiones dirigidas con capacidad de cada escenario.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `escenario_id` | bigint | sí |  | UQ FK→escenario_red |
| `centro_origen_id` | bigint | sí |  | UQ FK→centro |
| `centro_destino_id` | bigint | sí |  | UQ FK→centro |
| `capacidad` | numeric(12,2) | sí |  |  |

Restricciones CHECK:

- `ck_arista_capacidad`: `CHECK ((capacidad >= (0)))`
- `ck_arista_distinta`: `CHECK ((centro_origen_id <> centro_destino_id))`

## resultado_flujo

Cada ejecución del algoritmo de flujo máximo.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `escenario_id` | bigint | sí |  | FK→escenario_red |
| `algoritmo` | varchar(40) | sí |  |  |
| `flujo_maximo` | numeric(12,2) | sí |  |  |
| `ejecutado_por` | bigint |  |  | FK→usuario |
| `ejecutado_en` | timestamptz | sí | now() |  |

Restricciones CHECK:

- `ck_resultado_flujo`: `CHECK ((flujo_maximo >= (0)))`

## resultado_flujo_arista

Flujo, saturación y pertenencia al corte mínimo por arista.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `resultado_id` | bigint | sí |  | PK FK→resultado_flujo |
| `arista_id` | bigint | sí |  | PK FK→arista_red |
| `flujo` | numeric(12,2) | sí |  |  |
| `saturada` | boolean | sí | false |  |
| `en_corte_minimo` | boolean | sí | false |  |

Restricciones CHECK:

- `ck_flujo_no_negativo`: `CHECK ((flujo >= (0)))`

## auditoria

Bitácora automática de INSERT/UPDATE/DELETE con datos antes y después.

| Columna | Tipo | NN | Por defecto | Claves |
|---|---|:-:|---|---|
| `id` | bigint | sí |  | PK |
| `tabla` | varchar(60) | sí |  |  |
| `registro_id` | varchar(40) | sí |  |  |
| `accion` | varchar(10) | sí |  |  |
| `usuario_id` | bigint |  |  | FK→usuario |
| `datos_anteriores` | jsonb |  |  |  |
| `datos_nuevos` | jsonb |  |  |  |
| `ocurrido_en` | timestamptz | sí | now() |  |

Restricciones CHECK:

- `ck_auditoria_accion`: `CHECK (((accion) = ANY ((['INSERT', 'UPDATE', 'DELETE']))))`
