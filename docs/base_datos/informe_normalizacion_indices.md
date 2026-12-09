# Informe de normalización, vistas, índices y comparación de planes

Proyecto Integrador · EcoRAEE Cloud · PostgreSQL 16

Este informe cubre cuatro requisitos:

- **RF-BD-03:** normalización y justificación de excepciones.
- **RF-BD-04:** consultas y vistas.
- **RF-BD-06:** índices y comparación de planes.
- **CP-06:** optimización SQL antes y después de crear el índice.

Todos los objetos citados están en el repositorio y cada cifra se puede reproducir con un solo comando, indicado en cada sección.

| Archivo | Contenido |
|---|---|
| `database/init/01_ddl.sql` | Esquema: 25 tablas, claves y restricciones |
| `database/init/07_vistas.sql` | 5 vistas de consulta |
| `database/init/08_indices.sql` | 10 índices secundarios |
| `database/optimizacion/comparacion_planes.sql` | Medición antes/después (CP-06) |
| `database/optimizacion/resultado_ejemplo.txt` | Salida completa de una ejecución |
| `database/tests/03_vistas_indices.sql` | Pruebas de vistas e índices |

---

## 1. Normalización (RF-BD-03)

### 1.1 Primera forma normal (1FN)

Todas las columnas son atómicas: no hay listas separadas por comas, grupos repetidos ni columnas del tipo `telefono1`, `telefono2`. Las relaciones de muchos a muchos tienen su propia tabla:

- `transferencia_detalle` (transferencia ↔ dispositivo);
- `transicion_estado` (estado × estado).

**Excepción deliberada:** `auditoria.datos_anteriores` y `auditoria.datos_nuevos` son `JSONB`. Guardan una fotografía de la fila en el momento del cambio y la base nunca consulta sus campos internos para aplicar reglas. Es un registro histórico, no datos operativos. Normalizarlo obligaría a crear una tabla de auditoría por cada tabla auditada.

### 1.2 Segunda forma normal (2FN)

Todas las tablas usan una clave sustituta simple (`id` con `GENERATED ALWAYS AS IDENTITY`) o una clave compuesta sin atributos que dependan solo de una parte:

| Tabla con clave compuesta | Clave | Atributos no clave | Depende de toda la clave |
|---|---|---|---|
| `transferencia_detalle` | (transferencia_id, dispositivo_id) | — | sí (no tiene) |
| `transicion_estado` | (estado_origen_id, estado_destino_id) | — | sí (no tiene) |
| `resultado_flujo_arista` | (resultado_id, arista_id) | flujo, saturada, en_corte_minimo | sí: el flujo es de esa arista en ese cálculo |

### 1.3 Tercera forma normal (3FN) y BCNF

Los catálogos (`rol`, `tipo_centro`, `estado`, `clasificacion`) tienen dos claves candidatas, `id` y `codigo` (este último `UNIQUE`). Todo determinante es clave candidata, así que cumplen la forma normal de Boyce-Codd (BCNF). Los datos descriptivos (nombre de la categoría, de la marca, del centro) viven solo en su catálogo y el resto del esquema los referencia por clave foránea.

### 1.4 Redundancia controlada (excepciones a 3FN justificadas)

Cinco columnas se pueden derivar de otras tablas. Se conservan a propósito, y en cada caso la base de datos garantiza que no se contradigan con su origen:

| Columna | Se podría derivar de | Por qué se guarda | Cómo se mantiene coherente |
|---|---|---|---|
| `dispositivo.estado_id` | la última fila de `historial_estado` | Es el filtro más frecuente (listados, indicadores); derivarlo exigiría una subconsulta por equipo | Solo cambia con `fn_cambiar_estado`, que valida la transición (relación T) y escribe el historial en la misma transacción |
| `dispositivo.clasificacion_id` | la última `evaluacion_tecnica` | Las reglas RN-04 y los indicadores la leen directamente | El trigger `dispositivo_reglas` (RN-02) rechaza cualquier clasificación que no venga de una evaluación registrada |
| `dispositivo.centro_actual_id` | recepción y transferencias ejecutadas | Inventario por centro sin reconstruir todo el recorrido | Solo la cambian la recepción del lote y `sp_ejecutar_transferencia`, de forma atómica (RN-06) |
| `dispositivo.organizacion_generadora_id` | `lote.organizacion_generadora_id` | Un equipo puede registrarse sin lote (`lote_id` admite nulos) | El registro de un lote (`POST /lotes`) asigna la misma organización al lote y a sus equipos en una sola transacción |
| `resultado_flujo_arista.saturada` | flujo = capacidad de la arista | Es una fotografía del cálculo: si después cambia la capacidad de la arista, el resultado histórico no debe cambiar | Lo escribe el módulo de flujo máximo; el trigger RN-05 impide que el flujo supere la capacidad |

`recepcion.lote_id` coincide con `solicitud_recoleccion.lote_id` cuando la recepción viene de una solicitud. Se conserva porque `solicitud_id` admite nulos (una entrega directa no tiene solicitud) y porque `lote_id` es `UNIQUE` en `recepcion`: esa restricción es la que garantiza que un lote se reciba una sola vez.

---

## 2. Consultas y vistas (RF-BD-04)

`07_vistas.sql` define cinco vistas que reúnen los tipos de consulta que pide el requisito:

| Vista | Técnica | Para qué sirve |
|---|---|---|
| `v_trazabilidad_dispositivo` | 4 `JOIN` + 6 `LEFT JOIN` | Una fila por equipo con catálogos, lote, centro y cierre |
| `v_inventario_centro` | Agregación (`COUNT`, `SUM`, `GROUP BY`), `LEFT JOIN` y subconsulta escalar | Carga de cada centro frente a su capacidad. **La usa `GET /indicadores/detalle`** |
| `v_historial_detallado` | Funciones de ventana `LAG` y `ROW_NUMBER` con `WINDOW` | Orden de cada cambio y tiempo que el equipo pasó en el estado anterior |
| `v_ultimo_flujo_escenario` | `DISTINCT ON` | Último cálculo de flujo máximo de cada escenario |
| `v_cuellos_botella` | Vista sobre otra vista + `JOIN` | Aristas del corte mínimo del último cálculo |

Ejemplos de uso:

```sql
-- Equipos que llevan más de 7 días en un estado
SELECT dispositivo_id, estado_anterior, tiempo_en_estado_anterior
  FROM v_historial_detallado
 WHERE tiempo_en_estado_anterior > interval '7 days';

-- Centros por encima del 85 % de su capacidad
SELECT centro, capacidad_utilizada_pct FROM v_inventario_centro WHERE capacidad_utilizada_pct > 85;

-- Comprobación del teorema de flujo máximo / corte mínimo
SELECT escenario, sum(capacidad) AS corte_minimo, max(flujo_maximo_escenario) AS flujo_maximo
  FROM v_cuellos_botella GROUP BY escenario;
```

La prueba `database/tests/03_vistas_indices.sql` comprueba tres cosas:

- Cada vista cuadra con sus tablas base: una fila por dispositivo, inventario igual a los equipos abiertos y un único resultado por escenario.
- En los tres escenarios de la red, la capacidad del corte mínimo es igual al flujo máximo (105, 150 y 45 kg/mes).
- Los diez índices existen.

---

## 3. Índices (RF-BD-06)

PostgreSQL indexa automáticamente las claves primarias y las restricciones `UNIQUE`, **pero no las claves foráneas**. Sin índices secundarios, cualquier consulta «por dispositivo», «por centro» o «por estado» recorre la tabla completa (Seq Scan). `08_indices.sql` crea diez índices, cada uno justificado por una consulta real del sistema:

| Índice | Columnas | Consulta que atiende |
|---|---|---|
| `ix_historial_dispositivo_fecha` | (dispositivo_id, cambiado_en) | Historial de un equipo ya ordenado (`/dispositivos/{id}/trazabilidad`) |
| `ix_dispositivo_centro_estado` | (centro_actual_id, estado_id) | Inventario de un centro, transferencias por origen |
| `ix_dispositivo_estado` | (estado_id) | Filtro `?estado=` del listado e indicadores |
| `ix_dispositivo_lote` | (lote_id) | Recepción del lote completo |
| `ix_evidencia_dispositivo` | (dispositivo_id) parcial | Evidencias de un equipo |
| `ix_evidencia_transferencia` | (transferencia_id) parcial | Actas de una transferencia |
| `ix_evaluacion_dispositivo` | (dispositivo_id) | Evaluaciones de un equipo |
| `ix_transferencia_detalle_dispositivo` | (dispositivo_id) | Transferencias en las que participó un equipo (la PK empieza por `transferencia_id`) |
| `ix_auditoria_registro` | (tabla, registro_id, ocurrido_en) | Auditoría de un registro: es la tabla que más crece |
| `ix_resultado_flujo_escenario_fecha` | (escenario_id, ejecutado_en DESC, id DESC) | `DISTINCT ON` de `v_ultimo_flujo_escenario` |

Tres decisiones de diseño:

- **Índices compuestos en el orden del uso.** En `(dispositivo_id, cambiado_en)`, la primera columna filtra y la segunda entrega las filas ya ordenadas, así que el plan no necesita un `Sort`.
- **Índices parciales en `evidencia`.** Cada evidencia pertenece a un dispositivo **o** a una transferencia, nunca a ambos. El `WHERE ... IS NOT NULL` deja fuera la mitad de las filas de cada índice.
- **Sin índices de baja selectividad.** No se indexan columnas como `centro.activo` (dos valores) ni las tablas de catálogo, que tienen pocas filas. Un índice así no lo usaría el planificador y solo encarecería las escrituras.

---

## 4. Comparación de planes antes y después (CP-06)

### 4.1 Método

Con la base demo (103 equipos), el planificador elige Seq Scan aunque existan índices, porque leer unas pocas páginas es más barato. Para medir una situación realista, el script `comparacion_planes.sql` sigue estos pasos dentro de **una transacción que se revierte**:

1. Quita los cuatro índices que usan las consultas medidas.
2. Carga volumen sintético: **100 000 equipos**, **500 000 cambios de estado** y los **100 000 registros de auditoría** que generan los triggers.
3. Ejecuta `ANALYZE` y mide cada consulta con `EXPLAIN (ANALYZE, BUFFERS)` siete veces, guardando la **mediana** del tiempo, el nodo de lectura del plan, el costo estimado y los bloques leídos.
4. Crea los índices, vuelve a ejecutar `ANALYZE` y repite la medición.
5. Revierte: la base demo queda igual. Las secuencias de identificadores no se revierten en PostgreSQL, así que el siguiente equipo registrado tendrá un `id` alto; es inofensivo.

Para reproducir la medición:

```bash
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/optimizacion/comparacion_planes.sql
```

### 4.2 Consultas medidas

```sql
-- Q1: historial de un equipo (pantalla de trazabilidad)
SELECT * FROM historial_estado WHERE dispositivo_id = :equipo ORDER BY cambiado_en;
-- Q2: inventario de un centro en un estado
SELECT count(*), sum(peso_kg) FROM dispositivo WHERE centro_actual_id = :centro AND estado_id = :estado;
-- Q3: auditoría de un registro
SELECT * FROM auditoria WHERE tabla = 'dispositivo' AND registro_id = :equipo ORDER BY ocurrido_en;
```

### 4.3 Resultados

Medidos en PostgreSQL 16.15 (Docker) con la mediana de 7 ejecuciones. La salida completa está en `database/optimizacion/resultado_ejemplo.txt`.

| Consulta | Plan antes | Plan después | Costo estimado | Bloques leídos | Tiempo | Mejora |
|---|---|---|---|---|---|---|
| Q1 Historial de un equipo | Seq Scan (paralelo) + Sort | Index Scan | 9 290,9 → 24,1 | 5 759 → 8 | 14,178 ms → 0,010 ms | ≈ 1 400× |
| Q2 Inventario por centro y estado | Seq Scan | Bitmap Index Scan | 2 844,5 → 1 458,1 | 1 335 → 1 193 | 6,481 ms → 0,647 ms | ≈ 10× |
| Q3 Auditoría de un registro | Seq Scan | Index Scan | 7 420,1 → 8,4 | 5 915 → 4 | 13,650 ms → 0,007 ms | ≈ 1 950× |

Planes completos de Q1:

```
-- SIN índice
Gather Merge  (cost=9290.47..9290.93 rows=4) (actual time=11.176..14.339 rows=5)
  Workers Launched: 2
  ->  Sort  Sort Key: cambiado_en
        ->  Parallel Seq Scan on historial_estado  (cost=0.00..8290.43 rows=2)
              Filter: (dispositivo_id = 200121)
              Rows Removed by Filter: 166746
              Buffers: shared hit=5685
Execution Time: 14.349 ms

-- CON ix_historial_dispositivo_fecha
Index Scan using ix_historial_dispositivo_fecha on historial_estado  (cost=0.42..24.12 rows=5)
  Index Cond: (dispositivo_id = 200121)
  Buffers: shared hit=8
Execution Time: 0.018 ms
```

### 4.4 Interpretación

- **Q1 y Q3 (alta selectividad).** Cada consulta devuelve unas 5 filas de 500 000 (o de 100 000). Sin índice, PostgreSQL lee las ~5 800 páginas de la tabla y descarta el 99,999 % de las filas (`Rows Removed by Filter: 166746` por cada uno de los 3 procesos). Con el índice B-tree llega a las filas en unas 3 lecturas del árbol más las páginas de datos: de 5 759 a 8 bloques. En Q1 desaparece también el `Sort`, porque el índice ya entrega las filas en orden de `cambiado_en`.
- **Q2 (selectividad media).** La combinación centro + estado devuelve alrededor del 1,6 % de los equipos, repartidos por toda la tabla. El planificador elige un **Bitmap Index Scan**: marca en un mapa de bits las páginas que contienen filas, y en cada página revisa solo esas filas. Por eso los bloques leídos casi no bajan (1 335 → 1 193), mientras el tiempo baja 10 veces: ya no evalúa el filtro en 100 000 filas. Es la ganancia esperada para un filtro de selectividad media. Una mejora posterior sería un índice de cobertura, `(centro_actual_id, estado_id) INCLUDE (peso_kg)`, que permitiría un Index Only Scan.
- **Costo de los índices.** Cada índice añade trabajo a los `INSERT` y `UPDATE` de su tabla. Se aceptó porque el sistema consulta mucho más de lo que escribe: cada equipo cambia de estado unas pocas veces en todo su ciclo, pero su trazabilidad se consulta muchas veces.

### 4.5 Conclusión

El criterio de CP-06 («plan o tiempo mejora y se justifica») se cumple en las tres consultas. El plan pasa de Seq Scan a Index Scan o Bitmap Index Scan, el costo estimado baja entre 2 y 880 veces y el tiempo medido baja entre 10 y casi 2 000 veces sobre un volumen de 100 000 equipos.
