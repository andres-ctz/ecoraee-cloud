# Transacciones ACID, concurrencia, respaldo y recuperación

**Asignatura:** Sistemas de Gestión de Bases de Datos. Cubre RF-BD-07 y la evidencia de RNF-04
(integridad) y RNF-02 (copias de seguridad y recuperación).

| Script | Qué demuestra | Resultado |
|---|---|---|
| `database/tests/05_acid.sql` | atomicidad, consistencia, SAVEPOINT y rollback, en una sesión | 10 comprobaciones OK |
| `database/tests/05_concurrencia.sh` | aislamiento y bloqueos con dos sesiones reales en paralelo | 4 comprobaciones OK |
| `database/respaldo/respaldo_y_recuperacion.sh` | durabilidad, respaldo, falla simulada y recuperación | 6 comprobaciones OK |
| `database/tests/02_reglas.sql`, `04_solicitudes.sql` | rechazo de reglas de negocio sin efectos parciales | 12 + 13 OK |

Las salidas completas están en `evidence/base_datos/`.

## Cómo garantiza el sistema cada propiedad

| Propiedad | Mecanismo en EcoRAEE Cloud |
|---|---|
| **Atomicidad** | Cada petición de la API usa **una** conexión y **una** transacción (`get_conn`); al final llama a `conn.commit()`, y si hay excepción se hace rollback automático. Los procedimientos `sp_*` y los triggers corren dentro de esa misma transacción, así que un `RAISE EXCEPTION` deshace todo lo que hizo la petición. |
| **Consistencia** | PK, FK, `CHECK`, `UNIQUE`, la relación de transiciones δ (`fn_cambiar_estado`) y las reglas RN-02 a RN-09 en triggers. Ninguna transacción confirmada deja la base en un estado que viole esas reglas. |
| **Aislamiento** | Nivel `READ COMMITTED` (el predeterminado de PostgreSQL) más **bloqueo pesimista explícito**: `SELECT … FOR UPDATE` sobre el dispositivo en `fn_cambiar_estado`, sobre la transferencia y sus equipos en `sp_ejecutar_transferencia` y sobre el equipo en `sp_cerrar_trazabilidad`. La segunda sesión espera y, al continuar, relee la fila ya confirmada. |
| **Durabilidad** | WAL con `fsync = on`, `synchronous_commit = on` y `full_page_writes = on`, verificados por el script. En AWS se agregan los respaldos automáticos de RDS (ver al final). |

## 1. Atomicidad (`05_acid.sql`)

**A1: lote con un equipo inválido.** Se inserta un lote con 3 equipos y el tercero tiene
`peso_kg = -1`. El `CHECK ck_dispositivo_peso` lo rechaza y **no queda nada**: ni el lote ni los
2 equipos válidos.

```
OK  A1 el tercer equipo viola ck_dispositivo_peso -> new row for relation "dispositivo" violates check constraint "ck_dispositivo_peso"
OK  A1 atomicidad: no quedó ni el lote ni los 2 equipos válidos (todo o nada)
```

**A2: transferencia que supera la capacidad de la arista (RN-05, RN-06).** Se intenta transferir
60 kg por una arista de 40 kg. El procedimiento ya había bloqueado los equipos cuando lanzó el
error, y aun así ningún equipo cambió de centro y la transferencia sigue `PENDIENTE`.

```
OK  A2 rechazada -> RN-05: la transferencia (60.00 kg) supera la capacidad disponible de la arista (40.00 kg)
OK  A2 atomicidad (RN-06): los dos equipos siguen en el origen y la transferencia sigue PENDIENTE
```

## 2. Consistencia (`05_acid.sql`)

| Caso | Resultado |
|---|---|
| C1: transición REGISTRADO → CERRADO, fuera de δ | rechazada; el estado no cambia y no queda historial huérfano |
| C2: equipo con una organización inexistente | rechazado por la clave foránea |
| C3: invariante de conservación en una transferencia válida | el origen pierde 1 equipo, el destino gana 1 y **el total de equipos no cambia** (RN-06) |
| C4: auditoría | la transferencia queda en la bitácora con su alta y su cierre |

## 3. Rollback parcial y total

`SAVEPOINT` / `ROLLBACK TO SAVEPOINT` deshace solo lo posterior al punto de guardado; lo anterior
sigue en la transacción. Al final, `ROLLBACK` deja la base exactamente como estaba:

```
OK  SP ROLLBACK TO SAVEPOINT deshace solo lo posterior; lo anterior sigue en la transacción
OK  R  ROLLBACK final: ningún equipo de prueba quedó en la base
```

## 4. Control de concurrencia (`05_concurrencia.sh`)

El script abre **dos sesiones psql reales en paralelo** contra la misma base.

### 4.1 Actualización perdida evitada con bloqueo de fila

Dos operadores registran a la vez la recolección del mismo equipo. La sesión A ejecuta
`fn_cambiar_estado`, que bloquea la fila con `FOR UPDATE`, y tarda 3 s en confirmar. La sesión B
pide el mismo cambio un segundo después.

```
B esperó 2.12 s a que A terminara y luego recibió: Transición no permitida para el dispositivo …: RECOLECTADO -> RECOLECTADO
OK    solo hay 1 cambio en el historial: B releyó el estado ya confirmado por A (no hay actualización perdida)
```

Sin el bloqueo, las dos sesiones habrían leído `REGISTRADO` y escrito dos veces la misma
transición: una **actualización perdida** que además duplicaría el historial.

### 4.2 Espera acotada (`lock_timeout`)

Una sesión que no puede esperar define `SET lock_timeout = '1s'`. Si la fila está bloqueada, falla
en 1 s con SQLSTATE `55P03` en lugar de quedarse colgada, y su cambio no se aplica.

```
OK    B abortó tras 1.12 s con «canceling statement due to lock timeout» (SQLSTATE 55P03)
OK    el cambio de B no se aplicó (peso sigue en 1.00)
```

### 4.3 Interbloqueo detectado y resuelto

A bloquea el equipo 1 y luego el 2; B bloquea el 2 y luego el 1. PostgreSQL detecta el ciclo de
espera (tras `deadlock_timeout`, 1 s), aborta **una** de las dos transacciones con SQLSTATE
`40P01` y deja terminar a la otra. Los dos equipos quedan con el sufijo de la misma sesión: no hay
estado mezclado.

**Prevención en el código:** los procedimientos bloquean siempre en el mismo orden, primero la
transferencia y después sus equipos. Para un cliente, `40P01` y `55P03` son errores que se
resuelven **reintentando** la operación completa. La API fija `lock_timeout = 3 s` en sus
conexiones (`backend/app/db.py`) y responde **409** con un mensaje de reintento ante `40P01`,
`55P03` y `40001` (`backend/app/main.py`, prueba `backend/tests/test_concurrencia.py`).

## 5. Respaldo y recuperación (`respaldo_y_recuperacion.sh`)

El simulacro trabaja sobre una base aparte (`ecoraee_simulacro`); la base demo no se toca.

| Paso | Acción | Verificación |
|---|---|---|
| 1 | leer `fsync`, `synchronous_commit`, `full_page_writes`, `wal_level` | todos activos (`wal_level = replica`) |
| 2 | `pg_dump -Fc` de la base completa | archivo de ~124 KB con 25 tablas |
| 3 | `pg_restore` en una base nueva | mismas filas en las 25 tablas |
| 4 | **falla simulada:** `TRUNCATE` de dispositivos, lotes, transferencias, evidencias y auditoría (en cascada) | tablas vacías |
| 5 | recuperación con `pg_restore --clean` desde el respaldo | los conteos vuelven a coincidir y no hay referencias rotas |
| 6 (opcional, `--reinicio`) | un `COMMIT` y luego `docker compose restart db` | la fila confirmada sobrevive al reinicio |

Los respaldos se escriben en `database/respaldo/salida/`, que está en `.gitignore`: un respaldo
contiene datos y no debe subirse al repositorio.

**Objetivos de recuperación del entorno local:** RPO = el tiempo desde el último `pg_dump`; RTO de
segundos, porque la base de demostración ocupa unos 124 KB.

### Estrategia en AWS (RDS PostgreSQL)

| Necesidad | Servicio |
|---|---|
| Respaldo continuo | respaldos automáticos de RDS con retención de 7 días y **recuperación a un punto en el tiempo** (PITR), con un RPO de unos 5 minutos |
| Respaldo antes de cambios | instantánea manual de RDS antes de aplicar un script `database/init/1X_*.sql` |
| Falla de la zona | RDS **Multi-AZ**: réplica síncrona con conmutación automática (decisión de costo; ver el documento de arquitectura cloud) |
| Respaldo lógico portable | este mismo script con `pg_dump`, guardando el archivo en S3 cifrado (SSE) y con política de ciclo de vida |
| Prueba periódica | restaurar la instantánea en una instancia temporal y correr `01_verificacion.sql` |

## 6. Cómo reproducir

Desde la raíz del repositorio, con la base levantada:

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/05_acid.sql
bash database/tests/05_concurrencia.sh
bash database/respaldo/respaldo_y_recuperacion.sh            # agregar --reinicio para probar durabilidad
```
