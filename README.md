# EcoRAEE Cloud

Plataforma cloud para la gestión, trazabilidad y optimización de residuos electrónicos en un
ecosistema de economía circular. Proyecto Integrador de quinto semestre (UIDE).

**Empieza por el [documento maestro](docs/documento_maestro.md):** qué es el sistema, cómo está
organizado y qué se cubrió en cada materia.

**En AWS:** <https://d18beayjd8blua.cloudfront.net> (ECS Fargate + RDS Multi-AZ + CloudFront). Cómo se
despliega, cuánto cuesta y cómo apagarlo: [`infrastructure/README.md`](infrastructure/README.md);
evidencias en [`evidence/nube/`](evidence/nube/README.md).

## Estructura

| Carpeta           | Contenido                                                   |
|-------------------|-------------------------------------------------------------|
| `docs/`           | Memoria técnica, diagramas (Mermaid), decisiones, riesgos   |
| `frontend/`       | Aplicación cliente (React + Vite)                           |
| `backend/`        | API FastAPI (monolito en `app/`, microservicios en `servicios/`) |
| `gateway/`        | API Gateway nginx que reparte las rutas a los microservicios |
| `database/`       | Scripts SQL (`init/`) y pruebas (`tests/`)                  |
| `math/`           | Modelo de red, dataset, algoritmo de flujo máximo           |
| `infrastructure/` | CloudFormation (base y app), CodeBuild, carga de la base    |
| `innovation/`     | Análisis social, indicadores, escenario futuro, pitch       |
| `evidence/`       | Capturas, logs y métricas organizados por entrega           |

## Base de datos local (Docker)

```bash
cp .env.example .env          # edita DB_PASSWORD
docker compose up -d db       # solo la base (para desarrollar con uvicorn)
docker compose ps             # debe mostrar "healthy"
docker compose exec db psql -U ecoraee_admin -d ecoraee
```

Los scripts de `database/init/` se ejecutan en orden **solo la primera vez** que se crea el volumen:

1. `01_ddl.sql` – tablas, claves y restricciones
2. `02_catalogos.sql` – roles, estados, transiciones, clasificaciones
3. `03_funciones.sql` – `fn_cambiar_estado` (transiciones válidas + historial)
4. `04_datos_demo.sql` – datos sintéticos (15 dispositivos, 7 centros, red de 8 aristas)
5. `05_escenarios.sql` – escenarios de la red (base, ampliado, falla del taller)
6. `06_reglas.sql` – reglas RN-02..RN-08 (triggers y procedimientos) y auditoría
7. `07_vistas.sql` – 5 vistas de consulta (trazabilidad, inventario por centro, historial, flujo, cuellos de botella)
8. `08_indices.sql` – 10 índices secundarios
9. `09_solicitudes.sql` – solicitudes de recolección/entrega: regla RN-09 (acopio activo, una solicitud activa por lote, estados) y auditoría

En una base ya creada, un script nuevo se aplica a mano:

```bash
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/07_vistas.sql
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/08_indices.sql
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/init/09_solicitudes.sql
```

Para borrar todo y recrear desde cero:

```bash
docker compose down -v && docker compose up -d
```

Para correr las pruebas de la base:

```bash
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/tests/01_verificacion.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/02_reglas.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/03_vistas_indices.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/04_solicitudes.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/05_acid.sql
bash database/tests/05_concurrencia.sh               # dos sesiones en paralelo: bloqueos e interbloqueo
bash database/respaldo/respaldo_y_recuperacion.sh    # respaldo + simulacro de falla y recuperación
```

Modelo de datos, diccionario y resultados de estas pruebas: `docs/base_datos/`.

Comparación de planes antes/después de los índices (CP-06), con 100 000 equipos sintéticos en una
transacción que se revierte; el análisis está en `docs/base_datos/informe_normalizacion_indices.md`:

```bash
docker compose exec -T db psql -U ecoraee_admin -d ecoraee < database/optimizacion/comparacion_planes.sql
```

## Reglas

- Nunca subir `.env`, claves ni credenciales al repositorio.
- Solo datos sintéticos o anonimizados.

## Backend (FastAPI, entorno virtual)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip && pip install -r requirements.txt

# Establece la contraseña de los usuarios demo (no se guarda en el repo)
DEMO_PASSWORD='una-clave-de-desarrollo' python -m scripts.set_demo_passwords

uvicorn app.main:app --reload
```

- Documentación interactiva: <http://localhost:8000/docs> (botón **Authorize**: usuario = correo, por ejemplo `tecnico1@demo.local`).
- Estado: <http://localhost:8000/health>
- Pruebas (la base debe estar levantada): `DEMO_PASSWORD='una-clave-de-desarrollo' pytest -v`

### Usuarios demo (todos con la misma contraseña que definas arriba)

| Correo                          | Rol                    |
|---------------------------------|------------------------|
| `admin@demo.local`              | Administrador          |
| `generador1@demo.local`         | Generador (Ingeniería) |
| `operador1@demo.local`          | Operador de centro     |
| `tecnico1@demo.local`           | Técnico evaluador      |
| `coordinador1@demo.local`       | Coordinador logístico  |
| `reacondicionador1@demo.local`  | Reacondicionador       |
| `beneficiario1@demo.local`      | Entidad beneficiaria   |
| `comite@demo.local`             | Comité de arquitectura |

### Endpoints de la etapa 2

| Método | Ruta                                  | Roles                                   |
|--------|---------------------------------------|-----------------------------------------|
| POST   | `/auth/login`, GET `/auth/me`         | Todos                                   |
| GET    | `/catalogos/*`                        | Autenticados                            |
| POST   | `/lotes`, `/dispositivos`             | Generador, Operador, Admin              |
| POST   | `/lotes/{id}/recepcion`               | Operador, Admin                         |
| POST   | `/dispositivos/{id}/evaluacion`       | Solo Técnico evaluador (RN-02)          |
| POST   | `/dispositivos/{id}/estado`           | Coordinador, Reacondicionador, Admin    |
| GET    | `/dispositivos`, `/lotes`, `.../trazabilidad` | Todos menos la entidad beneficiaria (el generador solo ve lo suyo) |
| GET    | `/indicadores/resumen`                | Admin, Coordinador, Operador, Técnico, Comité |
| GET    | `/indicadores/detalle` (dashboard)    | Admin, Coordinador, Operador, Técnico, Comité |
| GET    | `/publico/resumen` (página principal) | Público, sin autenticación: solo agregados, sin datos personales |

## Microservicios (Docker Compose)

Toda la plataforma corre en contenedores: la base, cinco microservicios de la API, un API Gateway y
el frontend. Arquitectura y decisiones en [`docs/arquitectura_microservicios.md`](docs/arquitectura_microservicios.md).

```bash
cp .env.example .env                  # DB_PASSWORD y JWT_SECRET
docker compose up -d --build          # 8 contenedores
docker compose ps                     # servicios "healthy"
DEMO_PASSWORD='una-clave-de-desarrollo' backend/venv/bin/python -m scripts.set_demo_passwords   # desde backend/
```

| Servicio | Rutas | Acceso |
|---|---|---|
| `gateway` | todas | <http://localhost:8000> (salud: `/salud/<servicio>`, documentación: `/docs/<servicio>`) |
| `frontend` | aplicación web | <http://localhost:8080> |
| `auth` | `/auth` | solo por el gateway |
| `trazabilidad` | `/lotes`, `/dispositivos`, `/transferencias`, `/solicitudes`, `/catalogos`, `/indicadores/resumen` | solo por el gateway |
| `evidencias` | `/evidencias`, `/dispositivos/{id}/evidencias` | solo por el gateway |
| `red` | `/red` | solo por el gateway |
| `indicadores` | `/indicadores/detalle`, `/publico` | solo por el gateway |

Pruebas contra los microservicios (mismas pruebas, por HTTP a través del gateway):
`cd backend && API_URL=http://localhost:8000 DEMO_PASSWORD='...' pytest -q`

Escalar un servicio: `docker compose up -d --scale trazabilidad=3` (el gateway detecta las réplicas por DNS y reparte entre ellas, sin reiniciarse).

## Frontend (React + Vite)

Requiere Node.js 20+ (`sudo dnf install nodejs npm` en Fedora). Con la base y la API levantadas:

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

Si tu API no corre en el puerto 8000, crea `frontend/.env.local` con `VITE_API_URL=http://localhost:PUERTO`.
Sin sesión se muestra la **página principal** (neofuturismo + vidrio líquido, con carruseles y gráficos animados
alimentados en vivo por `GET /publico/resumen`; si la API no responde muestra una instantánea etiquetada).
El botón **Ingresar** abre la pantalla de acceso (`#/ingresar`): entra con un correo demo (ver tabla de usuarios)
y la contraseña que definiste en `DEMO_PASSWORD`. Código en `frontend/src/landing/`; animaciones con GSAP.

## Evidencias, transferencias y cierre (etapa 6)

Las evidencias (fotos y PDF, máx. 5 MB, validadas por su contenido) se guardan según `STORAGE_BACKEND` del `.env`:

- `local` (desarrollo): carpeta `backend/almacen_local/` (está en `.gitignore`).
- `s3` (AWS): bucket privado `S3_BUCKET_EVIDENCIAS`, cifrado en reposo y acceso por URL prefirmada de 5 minutos.
  El backend usa el **rol IAM de la instancia EC2**: no hay llaves de acceso en el código ni en el `.env`.

Después de actualizar, instala las dependencias nuevas: `pip install -r requirements.txt`.

| Método | Ruta | Roles |
|--------|------|-------|
| POST | `/evidencias` (multipart) | Técnico (EVALUACION), Operador (RECEPCION), Coordinador (TRANSFERENCIA, CIERRE), Admin |
| GET | `/dispositivos/{id}/evidencias`, `/evidencias/{id}/acceso` | Quien puede ver el equipo |
| DELETE | `/evidencias/{id}` | Quien la subió o Admin (no si respalda un cierre) |
| PATCH / DELETE | `/dispositivos/{id}` | Generador, Operador, Admin (solo en estado REGISTRADO) |
| POST | `/transferencias`, `/transferencias/{id}/ejecutar` | Coordinador, Admin |
| GET | `/transferencias` | Coordinador, Admin, Comité |
| POST | `/dispositivos/{id}/cierre` | Coordinador, Admin |
