# Índice de evidencias

Índice de la sección 10.5: cada archivo lleva el identificador del requisito o caso de prueba y
se relaciona con la [matriz de trazabilidad](../docs/matriz_trazabilidad.md) y el
[plan de pruebas](../docs/plan_pruebas.md).

**Condiciones de ejecución (2026-12-09):** Linux x86_64 · PostgreSQL 16 en Docker
(`docker-compose.yml`) · API FastAPI con Python 3.15 · frontend React + Vite · base demo con datos
sintéticos (`@demo.local`, organizaciones "(demo)"). Las salidas no contienen contraseñas, hashes
ni tokens; las rutas locales se reemplazaron por `<ruta>`.

**Tipo:** D = resultado definitivo · P = evidencia de desarrollo (se repetirá en AWS).

## Base de datos (`base_datos/`)

| Archivo | Requisito / caso | Cómo se genera | Resultado | Tipo |
|---|---|---|---|:-:|
| `01_verificacion.txt` | RF-BD-02, CP-02, CP-03, CP-14 | `database/tests/01_verificacion.sql` | conteos, historial ordenado, transición inválida bloqueada, rollback, duplicado bloqueado | D |
| `02_reglas.txt` | RF-BD-05, RF-MD-01, CP-03, CP-05 | `database/tests/02_reglas.sql` | RN-02, RN-03, RN-04, RN-05 y RN-08 bloquean; transferencia atómica; auditoría | D |
| `03_vistas_indices.txt` | RF-BD-04, RF-BD-06, CP-08 | `database/tests/03_vistas_indices.sql` | 5 vistas correctas; corte mínimo = flujo máximo en los 3 escenarios; 10 índices | D |
| `04_solicitudes.txt` | RF-BD-05 (RN-09) | `database/tests/04_solicitudes.sql` | ciclo PENDIENTE → PROGRAMADA → CANCELADA y bloqueos de RN-09 | D |
| `05_acid.txt` | RF-BD-07, RNF-04, CP-04, CP-05 | `database/tests/05_acid.sql` | atomicidad, consistencia, clave foránea, savepoint, rollback final | D |
| `05_concurrencia.txt` | RF-BD-07 | `bash database/tests/05_concurrencia.sh` | bloqueo de fila sin actualización perdida, `lock_timeout` (55P03), interbloqueo (40P01) | D |
| `respaldo_y_recuperacion.txt` | RF-BD-07, RNF-02 | `bash database/respaldo/respaldo_y_recuperacion.sh` | `pg_dump`, falla simulada y recuperación con conteos iguales | D |
| `CP-06_comparacion_planes.txt` | RF-BD-06, CP-06 | `database/optimizacion/comparacion_planes.sql` | Seq Scan → Index Scan; historial de un equipo 15,0 → 0,006 ms | D |

## Integración (`integracion/`)

| Archivo | Requisito / caso | Cómo se genera | Resultado | Tipo |
|---|---|---|---|:-:|
| `pytest_api.txt` | RF-INT-01..05, CP-01..05, CP-09, CP-14 | `cd backend && DEMO_PASSWORD=… pytest -v` | 40/40 pruebas aprobadas (incluye el 409 ante un registro bloqueado) | D |
| `pytest_flujo_maximo.txt` | RF-MD-04, CP-07, CP-08 | `cd math && pytest -v` | 6/6 pruebas aprobadas | D |
| `RNF-01_rendimiento_api.md` | RNF-01 | `python -m scripts.medir_rendimiento http://localhost:8011 50 10` | p95 ≤ 234 ms en todas las operaciones, 0 % errores | P |

## Capturas (`capturas/`)

| Archivo | Requisito / caso | Qué muestra | Tipo |
|---|---|---|:-:|
| `RF-INT-02_dispositivos.png` | RF-INT-02, CP-02 | listado de equipos con estado | D |
| `CP-05_transferencias.png` | RF-INT-02, CP-05 | transferencias entre centros con evidencia | D |
| `CP-07_CP-08_CP-09_red_flujo_corte_minimo.png` | RF-INT-04, CP-07..09 | red con flujo por arista, aristas saturadas y corte mínimo | P (falta RDS) |
| `CP-14_trazabilidad_ciclo_completo.png` | RF-INT-03, CP-14 | SN-DEMO-0001: historial completo, evidencia y cierre | D |
| `RF-INT-05_indicadores.png` | RF-INT-05 | dashboard de indicadores | D |
| `RF-INT-05_pagina_publica.png` | RF-INT-05, RNF-10 | página pública solo con agregados | D |
| `CP-15_movil_error_de_acceso.png` | RNF-07, CP-15 | mensaje de error de acceso en móvil | D |
| `CP-15_movil_solicitudes_generador.png` | RNF-07, CP-15 | solicitud de recolección del generador en móvil | D |

## Nube (`nube/`)

Despliegue en AWS del 2026-12-14: CP-10 conectividad, CP-11 IAM, CP-12 IaC, CP-13 monitoreo,
pruebas de la API contra la nube, RNF-01 repetido en AWS y capturas. Índice y resultados en
[`nube/README.md`](nube/README.md); costos en `infrastructure/README.md`.

## Cómo regenerar todo

Desde la raíz, con la base levantada (`docker compose up -d`) y la API en marcha:

```bash
for t in 01_verificacion 02_reglas 03_vistas_indices 04_solicitudes 05_acid; do
  docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee \
    < database/tests/$t.sql > evidence/base_datos/$t.txt 2>&1
done
bash database/tests/05_concurrencia.sh > evidence/base_datos/05_concurrencia.txt
bash database/respaldo/respaldo_y_recuperacion.sh > evidence/base_datos/respaldo_y_recuperacion.txt
docker compose exec -T db psql -U ecoraee_admin -d ecoraee \
  < database/optimizacion/comparacion_planes.sql > evidence/base_datos/CP-06_comparacion_planes.txt
(cd backend && DEMO_PASSWORD='…' pytest -v > ../evidence/integracion/pytest_api.txt)
(cd math && ../backend/venv/bin/pytest -v > ../evidence/integracion/pytest_flujo_maximo.txt)
(cd backend && DEMO_PASSWORD='…' python -m scripts.medir_rendimiento http://localhost:8000 50 10 > ../evidence/integracion/RNF-01_rendimiento_api.md)
```

## Defectos, decisiones y limitaciones

Ver "Defectos registrados y vueltos a probar" y "Limitaciones" en
[`docs/plan_pruebas.md`](../docs/plan_pruebas.md).
