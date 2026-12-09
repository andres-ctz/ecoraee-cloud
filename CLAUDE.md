# CLAUDE.md — EcoRAEE Cloud

Plataforma de trazabilidad de residuos electrónicos (Proyecto Integrador UIDE). Backend FastAPI +
psycopg 3 con SQL explícito, PostgreSQL 16 en Docker, frontend React + Vite. Todo el código, los
comentarios, los nombres y los commits van **en español**.

## Estructura

| Ruta | Contenido |
|------|-----------|
| `docker-compose.yml` | Solo la base PostgreSQL 16 (puerto `127.0.0.1:5432`). Monta `database/init/` como scripts de arranque. |
| `database/init/` | `01_ddl` (tablas), `02_catalogos`, `03_funciones` (`fn_cambiar_estado`), `04_datos_demo`, `05_escenarios` (red), `06_reglas` (triggers RN-02..RN-08, auditoría), `07_vistas` (5 vistas), `08_indices` (10 índices), `09_solicitudes` (RN-09); `10_*` en adelante para cambios nuevos. |
| `database/optimizacion/` | `comparacion_planes.sql`: medición antes/después de índices con volumen sintético en transacción revertida (CP-06). |
| `database/tests/` | Pruebas SQL (`01_verificacion.sql`; `02_reglas`, `03_vistas_indices`, `04_solicitudes`, `05_acid` en transacción revertida) y `05_concurrencia.sh` (dos sesiones en paralelo). |
| `database/respaldo/` | `respaldo_y_recuperacion.sh`: `pg_dump` + simulacro de falla y recuperación en una base aparte. Salida en `salida/` (ignorada). |
| `docs/` | `base_datos/` (modelo EER y relacional, diccionario, normalización e índices, pruebas ACID), `matematicas/` (formalización y red). |
| `evidence/` | Salidas de las pruebas y capturas, por asignatura. |
| `backend/app/` | `main.py` (app, CORS, manejo de errores de la base), `db.py` (pool), `deps.py` (JWT y `require_roles`), `config.py` (lee `../.env`), `schemas.py` (Pydantic), `security.py`, `storage.py` (evidencias local/S3). |
| `backend/app/routers/` | `auth`, `catalogos`, `dispositivos` (lotes, trazabilidad, `/indicadores/resumen`), `indicadores` (`/indicadores/detalle`), `red` (flujo máximo), `evidencias`, `transferencias`, `solicitudes` (recolección/entrega de lotes: crear, listar, programar, cancelar), `publico` (`/publico/resumen`, sin auth, solo agregados). |
| `backend/tests/` | Pytest contra la base local real (`conftest.py`: fixtures `client`, `h` con cabeceras por rol, `lote_recibido`). |
| `backend/scripts/set_demo_passwords.py` | Fija la contraseña de los usuarios `@demo.local`. |
| `math/` | `flujo_maximo.py` (Edmonds-Karp + corte mínimo) y sus pruebas; `datos/escenarios.csv` + `comparar_escenarios.py` (comparación sin base, salida en `resultados/`); el router `red` lo importa por ruta. |
| `frontend/src/` | `App.jsx` (login, pestañas, dispositivos, lotes, red), `Indicadores.jsx` (dashboard), `Extras.jsx` (evidencias, cierre, transferencias), `Solicitudes.jsx` (solicitudes de recolección/entrega), `api.js` (cliente fetch con token), `ui.jsx` (piezas compartidas), `sistema.css` (estilos del sistema), `styles.css` (base global). `landing/`: página principal pública y acceso (GSAP, estilos aislados bajo `.lp` en `landing.css`). |

## Levantar el entorno

```bash
# Base de datos (desde la raíz). Requiere .env (copiar de .env.example; NO editar ni subir .env)
docker compose up -d && docker compose ps          # debe quedar "healthy"
docker compose exec db psql -U ecoraee_admin -d ecoraee

# Los scripts de init/ corren SOLO al crear el volumen. En una base ya creada se aplica uno a mano:
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/0X_nombre.sql
# Recrear desde cero (borra datos):  docker compose down -v && docker compose up -d

# Backend
cd backend
python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt
DEMO_PASSWORD='mi-clave' python -m scripts.set_demo_passwords   # mín. 8 caracteres
uvicorn app.main:app --reload                                   # http://localhost:8000/docs

# Frontend (Node 20+)
cd frontend && npm install && npm run dev                       # http://localhost:5173
# Otra URL de API: frontend/.env.local con VITE_API_URL=http://localhost:PUERTO
```

## Pruebas

```bash
cd backend && DEMO_PASSWORD='mi-clave' pytest -q     # la base debe estar levantada y con esa contraseña demo
cd math && ../backend/venv/bin/pytest -q             # algoritmo de flujo máximo (sin base)
cd frontend && npm run build                          # verificación de compilación del frontend
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/02_reglas.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/03_vistas_indices.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/04_solicitudes.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/05_acid.sql
bash database/tests/05_concurrencia.sh                # desde la raíz: dos sesiones en paralelo
bash database/respaldo/respaldo_y_recuperacion.sh     # respaldo + simulacro (no toca la base demo)
python3 math/comparar_escenarios.py                   # regenera math/resultados/comparacion_escenarios.md
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/optimizacion/comparacion_planes.sql   # CP-06
```

Las pruebas de la API crean sus propios lotes/dispositivos (series aleatorias) sobre la base demo y
no la reinician: no asumas conteos exactos, compara totales entre endpoints o usa `>=`.

## Convenciones

- **SQL explícito** con psycopg 3 y parámetros `%s`; nunca concatenar valores en el SQL (solo
  nombres de columna de una lista blanca, como en `actualizar_dispositivo`). Filas como `dict` (`dict_row`).
- Conexión por petición con `conn=Depends(get_conn)`; los endpoints que escriben llaman
  **`conn.commit()`** explícitamente al final (si hay excepción, rollback automático).
- Permisos con `Depends(require_roles(ADMIN, COORDINADOR, ...))` usando las constantes de `deps.py`.
  El frontend replica los roles solo para ordenar pestañas; el backend siempre valida.
- Las reglas de negocio viven en la base (funciones `sp_*`, `fn_*`, triggers); sus `RAISE EXCEPTION`
  se convierten en 409 en `main.py`. Mensajes con el código de regla (`RN-0X: ...`).
- Scripts SQL nuevos: archivo nuevo `database/init/10_...sql` en adelante, repetible
  (`CREATE OR REPLACE`, `DROP TRIGGER IF EXISTS`, ...). No modificar `01`–`09`.
- No cambiar rutas ni formas de respuesta existentes; solo agregar.
- Sin dependencias nuevas salvo necesidad real. Solo datos sintéticos (`@demo.local`, organizaciones "(demo)").
- Nunca tocar `.env`, claves ni credenciales. En AWS, S3 se usa con el rol IAM de la instancia.
- Frontend: componentes funcionales, `api()` de `api.js`, piezas de `ui.jsx` (`useAccion`/`Aviso`, `Encabezado`,
  `Campo`, `Estado`, `Archivo`, `Vacio`, `Cargando`) y clases de `sistema.css` (`superficie`, `tabla`, `fila`, `chip-*`,
  `boton boton-primario|boton-suave`, `aviso ok|error`). Todo el sistema vive bajo `.lp.sis`; diseño en `DESIGN.md`.
- Git: ramas `feature/...`, commits pequeños con mensaje en español.
