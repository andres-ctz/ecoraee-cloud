# Modelo de datos: conceptual (EER), lógico relacional y físico

**Asignatura:** Sistemas de Gestión de Bases de Datos. Requisitos RF-BD-01 y RF-BD-02.

Documentos relacionados:

- [`diccionario_datos.md`](diccionario_datos.md): las 25 tablas, columna por columna.
- [`informe_normalizacion_indices.md`](informe_normalizacion_indices.md): normalización (RF-BD-03), vistas, índices y planes.
- [`pruebas_acid.md`](pruebas_acid.md): transacciones, concurrencia y recuperación (RF-BD-07).

## 1. Modelo conceptual EER

### 1.1 Entidades

| Grupo | Entidades |
|---|---|
| Actores | ORGANIZACIÓN, USUARIO, ROL |
| Red física | CENTRO, TIPO DE CENTRO |
| Equipos | DISPOSITIVO, LOTE, CATEGORÍA, MARCA |
| Ciclo de vida | ESTADO, CLASIFICACIÓN, SOLICITUD, RECEPCIÓN, EVALUACIÓN TÉCNICA, HISTORIAL DE ESTADO, TRANSFERENCIA, EVIDENCIA, CIERRE DE TRAZABILIDAD |
| Modelo de red | ESCENARIO, ARISTA, RESULTADO DE FLUJO |
| Gobierno | AUDITORÍA |

### 1.2 Diagrama entidad-relación

Notación de patas de gallo: `||` = exactamente uno, `o|` = cero o uno, `}o` = cero o muchos,
`}|` = uno o muchos.

```mermaid
erDiagram
  ORGANIZACION ||--o{ USUARIO : "agrupa"
  ROL ||--o{ USUARIO : "define permisos de"
  ORGANIZACION ||--o{ CENTRO : "opera"
  TIPO_CENTRO ||--o{ CENTRO : "clasifica"
  ORGANIZACION ||--o{ LOTE : "genera"
  USUARIO ||--o{ LOTE : "registra"
  LOTE |o--o{ DISPOSITIVO : "contiene"
  ORGANIZACION ||--o{ DISPOSITIVO : "es dueña de"
  CATEGORIA ||--o{ DISPOSITIVO : "tipifica"
  MARCA ||--o{ DISPOSITIVO : "fabrica"
  ESTADO ||--o{ DISPOSITIVO : "estado actual"
  CLASIFICACION |o--o{ DISPOSITIVO : "clasificación vigente"
  CENTRO |o--o{ DISPOSITIVO : "ubica"
  ESTADO }o--o{ ESTADO : "transición permitida"
  LOTE ||--o{ SOLICITUD : "se solicita en"
  USUARIO ||--o{ SOLICITUD : "pide"
  CENTRO ||--o{ SOLICITUD : "recibe pedido"
  LOTE ||--o| RECEPCION : "se recibe en"
  SOLICITUD |o--o| RECEPCION : "se atiende con"
  CENTRO ||--o{ RECEPCION : "registra"
  DISPOSITIVO ||--o{ EVALUACION : "es evaluado en"
  USUARIO ||--o{ EVALUACION : "evalúa (técnico)"
  CLASIFICACION ||--o{ EVALUACION : "resulta en"
  DISPOSITIVO ||--o{ HISTORIAL : "cambia de estado"
  CENTRO ||--o{ TRANSFERENCIA : "origen / destino"
  TRANSFERENCIA }o--|{ DISPOSITIVO : "mueve"
  DISPOSITIVO |o--o{ EVIDENCIA : "respalda"
  TRANSFERENCIA |o--o{ EVIDENCIA : "respalda (acta)"
  DISPOSITIVO ||--o| CIERRE : "se cierra con"
  EVIDENCIA ||--o{ CIERRE : "sustenta"
  CENTRO ||--o{ CIERRE : "destino final"
  ESCENARIO ||--|{ ARISTA : "define"
  CENTRO ||--o{ ARISTA : "origen / destino"
  ESCENARIO ||--o{ RESULTADO_FLUJO : "se calcula en"
  RESULTADO_FLUJO }o--|{ ARISTA : "flujo por arista"
  USUARIO |o--o{ AUDITORIA : "es autor de"
```

### 1.3 Elementos extendidos (EER)

**Especialización de CENTRO por tipo: disjunta y total.** Todo centro es de exactamente un tipo:
acopio, reacondicionamiento, reciclaje, disposición o beneficiario.

```mermaid
graph TD
  CENTRO -->|d, total| ACOPIO & REACONDICIONAMIENTO & RECICLAJE & DISPOSICION & BENEFICIARIO
  USUARIO -->|d, total| GENERADOR & OPERADOR & TECNICO & COORDINADOR & REACONDICIONADOR & BENEFICIARIA & ADMINISTRADOR & COMITE
```

- *Cómo se implementa:* una sola tabla `centro` con el discriminador `tipo_centro_id`. Las
  subclases no tienen atributos propios; lo que cambia es su papel en las reglas (RN-08 y RN-09) y
  en la red. Por eso no se justifican tablas separadas.

**Especialización de USUARIO por rol: disjunta y total.** Se implementa igual, con una tabla y el
discriminador `rol_id`. Los permisos de cada subclase se aplican en la API (`require_roles`) y en
los triggers (RN-02).

**Entidad débil: CIERRE DE TRAZABILIDAD.** No existe sin su dispositivo. Su clave primaria es la
misma clave foránea `dispositivo_id`, lo que además garantiza que cada equipo se cierra como
máximo una vez.

**Relaciones recursivas:**

- *Transición permitida* (ESTADO–ESTADO, N:M) → tabla asociativa `transicion_estado`.
- *Arista* (CENTRO–CENTRO dentro de un ESCENARIO, ternaria) → tabla `arista_red` con
  `UNIQUE (escenario, origen, destino)`.

**Categoría (unión) en EVIDENCIA.** Una evidencia pertenece a un dispositivo **o** a una
transferencia. Se implementa con dos FK opcionales y el `CHECK ck_evidencia_asociada`, que exige
al menos una de las dos.

**Relaciones N:M con atributos:**

- TRANSFERENCIA–DISPOSITIVO → `transferencia_detalle`.
- RESULTADO_FLUJO–ARISTA → `resultado_flujo_arista`, con los atributos flujo, saturada y
  en_corte_minimo.

### 1.4 Restricciones de cardinalidad que impone el negocio

| Restricción | Cómo la garantiza la base |
|---|---|
| Un lote se recibe a lo sumo una vez | `UNIQUE (recepcion.lote_id)` |
| Un lote tiene a lo sumo una solicitud activa | índice único parcial `uq_solicitud_activa_por_lote` (RN-09) |
| Un dispositivo se cierra a lo sumo una vez | PK de `cierre_trazabilidad` = `dispositivo_id` |
| Un dispositivo aparece una vez por transferencia | PK compuesta de `transferencia_detalle` |
| Una arista no se repite en un escenario | `UNIQUE (escenario_id, centro_origen_id, centro_destino_id)` |

## 2. Modelo lógico relacional

Notación: <u>subrayado</u> = clave primaria; <sup>FK→t</sup> = clave foránea hacia t. Son 25
relaciones obtenidas del esquema real.

- **ORGANIZACION**(<u>id</u>, nombre, tipo)
- **ROL**(<u>id</u>, codigo, nombre)
- **USUARIO**(<u>id</u>, organizacion_id<sup>FK→organizacion</sup>, rol_id<sup>FK→rol</sup>, nombre_completo, email, password_hash, activo, creado_en)
- **TIPO_CENTRO**(<u>id</u>, codigo, nombre)
- **CENTRO**(<u>id</u>, organizacion_id<sup>FK→organizacion</sup>, tipo_centro_id<sup>FK→tipo_centro</sup>, nombre, capacidad_kg_periodo, activo)
- **CATEGORIA_DISPOSITIVO**(<u>id</u>, nombre)
- **MARCA**(<u>id</u>, nombre)
- **ESTADO**(<u>id</u>, codigo, nombre, es_final)
- **TRANSICION_ESTADO**(<u>estado_origen_id</u><sup>FK→estado</sup>, <u>estado_destino_id</u><sup>FK→estado</sup>)
- **CLASIFICACION**(<u>id</u>, codigo, nombre, es_asignable_beneficiario)
- **LOTE**(<u>id</u>, codigo, organizacion_generadora_id<sup>FK→organizacion</sup>, creado_por<sup>FK→usuario</sup>, creado_en)
- **DISPOSITIVO**(<u>id</u>, codigo_unico, numero_serie, categoria_id<sup>FK→categoria_dispositivo</sup>, marca_id<sup>FK→marca</sup>, modelo, lote_id<sup>FK→lote</sup>, organizacion_generadora_id<sup>FK→organizacion</sup>, peso_kg, estado_id<sup>FK→estado</sup>, clasificacion_id<sup>FK→clasificacion</sup>, centro_actual_id<sup>FK→centro</sup>, creado_en)
- **SOLICITUD_RECOLECCION**(<u>id</u>, tipo, lote_id<sup>FK→lote</sup>, solicitante_id<sup>FK→usuario</sup>, centro_destino_id<sup>FK→centro</sup>, estado, observaciones, creada_en, fecha_programada, actualizada_en)
- **RECEPCION**(<u>id</u>, solicitud_id<sup>FK→solicitud_recoleccion</sup>, lote_id<sup>FK→lote</sup>, centro_id<sup>FK→centro</sup>, operador_id<sup>FK→usuario</sup>, recibida_en, observaciones)
- **EVALUACION_TECNICA**(<u>id</u>, dispositivo_id<sup>FK→dispositivo</sup>, tecnico_id<sup>FK→usuario</sup>, clasificacion_id<sup>FK→clasificacion</sup>, observaciones, evaluada_en)
- **HISTORIAL_ESTADO**(<u>id</u>, dispositivo_id<sup>FK→dispositivo</sup>, estado_anterior_id<sup>FK→estado</sup>, estado_nuevo_id<sup>FK→estado</sup>, usuario_id<sup>FK→usuario</sup>, cambiado_en, nota)
- **TRANSFERENCIA**(<u>id</u>, centro_origen_id<sup>FK→centro</sup>, centro_destino_id<sup>FK→centro</sup>, responsable_id<sup>FK→usuario</sup>, estado, creada_en, cerrada_en)
- **TRANSFERENCIA_DETALLE**(<u>transferencia_id</u><sup>FK→transferencia</sup>, <u>dispositivo_id</u><sup>FK→dispositivo</sup>)
- **EVIDENCIA**(<u>id</u>, dispositivo_id<sup>FK→dispositivo</sup>, transferencia_id<sup>FK→transferencia</sup>, tipo, proposito, clave_s3, nombre_archivo, subida_por<sup>FK→usuario</sup>, subida_en)
- **CIERRE_TRAZABILIDAD**(<u>dispositivo_id</u><sup>FK→dispositivo</sup>, centro_destino_id<sup>FK→centro</sup>, tipo_destino, fecha_confirmacion, confirmado_por<sup>FK→usuario</sup>, evidencia_id<sup>FK→evidencia</sup>)
- **ESCENARIO_RED**(<u>id</u>, nombre, descripcion, unidad, periodo, creado_en)
- **ARISTA_RED**(<u>id</u>, escenario_id<sup>FK→escenario_red</sup>, centro_origen_id<sup>FK→centro</sup>, centro_destino_id<sup>FK→centro</sup>, capacidad)
- **RESULTADO_FLUJO**(<u>id</u>, escenario_id<sup>FK→escenario_red</sup>, algoritmo, flujo_maximo, ejecutado_por<sup>FK→usuario</sup>, ejecutado_en)
- **RESULTADO_FLUJO_ARISTA**(<u>resultado_id</u><sup>FK→resultado_flujo</sup>, <u>arista_id</u><sup>FK→arista_red</sup>, flujo, saturada, en_corte_minimo)
- **AUDITORIA**(<u>id</u>, tabla, registro_id, accion, usuario_id<sup>FK→usuario</sup>, datos_anteriores, datos_nuevos, ocurrido_en)

**Transformación EER → relacional aplicada:**

| Construcción EER | Regla de transformación | Resultado |
|---|---|---|
| Entidad fuerte | una relación con su PK | `dispositivo`, `lote`, `centro`… |
| 1:N | FK en el lado N | `dispositivo.lote_id`, `centro.tipo_centro_id`… |
| 1:1 opcional | FK con `UNIQUE` en el lado opcional | `recepcion.lote_id UNIQUE` |
| N:M | relación asociativa con PK compuesta | `transferencia_detalle`, `transicion_estado`, `resultado_flujo_arista` |
| Entidad débil | PK = FK del dueño | `cierre_trazabilidad(dispositivo_id)` |
| Especialización sin atributos propios | una tabla + discriminador | `centro.tipo_centro_id`, `usuario.rol_id` |
| Categoría (unión) | FK opcionales + CHECK | `evidencia(dispositivo_id, transferencia_id)` |
| Atributo multivaluado o histórico | relación aparte | `historial_estado`, `evaluacion_tecnica` |

## 3. Modelo físico (PostgreSQL 16)

| Decisión | Detalle | Motivo |
|---|---|---|
| Claves sustitutas | `BIGINT GENERATED ALWAYS AS IDENTITY` en las tablas que crecen; `SMALLINT` con id fijo en los catálogos | estables, compactas y sin colisiones; los catálogos se referencian por id en los scripts |
| Identificador público | `dispositivo.codigo_unico UUID DEFAULT gen_random_uuid()` | RN-01: no se puede adivinar y es único entre sistemas |
| Dinero y peso | `NUMERIC(8,2)` / `NUMERIC(12,2)` | exactitud decimal; evita el error de redondeo de `float` |
| Fechas | `TIMESTAMPTZ DEFAULT now()` | auditoría con zona horaria; se guarda en UTC |
| Dominios cerrados | `CHECK (x IN (...))` para estados de solicitud y transferencia, tipo y propósito de evidencia | listas cortas y estables, sin necesidad de un catálogo |
| Auditoría flexible | `JSONB` en `auditoria.datos_anteriores` y `datos_nuevos` | una sola tabla audita cualquier entidad |
| Índices | 10 índices secundarios + 2 de solicitudes | ver el informe de índices (RF-BD-06) |
| Archivos | solo metadatos en la base; el binario va en S3 (`clave_s3 UNIQUE`) | la base no crece con imágenes; el acceso a S3 se controla por IAM |

**Volumen esperado por periodo (supuesto de diseño):** del orden de 10³ dispositivos, ~5
cambios de estado por equipo y 10¹ centros. Las tablas que crecen son `dispositivo`,
`historial_estado`, `evidencia` y `auditoria`, y son las que tienen índices. La prueba CP-06 se
hizo con 100 000 dispositivos y 500 000 cambios de estado para verificar que el diseño escala.

## 4. Reglas de integridad (RF-BD-02)

| Nivel | Mecanismo | Ejemplos |
|---|---|---|
| Entidad | PK en todas las tablas | 25 de 25 |
| Referencial | FK (`ON DELETE` por defecto: `NO ACTION`) | no se puede borrar un centro con equipos o aristas |
| Dominio | tipos, `NOT NULL`, `CHECK`, `DEFAULT` | `peso_kg > 0`, `capacidad >= 0`, `origen <> destino` |
| Unicidad | `UNIQUE` y un índice único parcial | email, código de lote, número de serie por marca, una solicitud activa por lote |
| Negocio | triggers y procedimientos (`06_reglas.sql`, `09_solicitudes.sql`) | RN-02 a RN-09; ver `docs/matematicas/formalizacion_y_red.md` |
| Trazabilidad | `historial_estado` + `auditoria` mediante triggers | RN-01: cada cambio queda registrado con su autor |

## 5. Cómo se recrea (RNF-09)

```bash
docker compose down -v && docker compose up -d   # ejecuta database/init/01..09 en orden
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/tests/01_verificacion.sql
```
