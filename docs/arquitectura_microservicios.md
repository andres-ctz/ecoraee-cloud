# Arquitectura de microservicios — EcoRAEE Cloud

La API de EcoRAEE nació como un monolito FastAPI (`backend/app/main.py`). Para aplicar lo visto en
clase se descompuso en **cinco microservicios por dominio de negocio**, cada uno en su propio
contenedor, detrás de un **API Gateway** y orquestados con **Docker Compose**.

## 1. Vista general

```mermaid
flowchart LR
    U[Navegador] -->|:8080| FE[frontend<br/>nginx + React]
    U -->|:8000| GW[gateway<br/>nginx]
    GW -->|/auth| AU[auth]
    GW -->|/lotes /dispositivos<br/>/transferencias /solicitudes<br/>/catalogos| TR[trazabilidad]
    GW -->|/evidencias| EV[evidencias]
    GW -->|/red| RD[red]
    GW -->|/indicadores /publico| IN[indicadores]
    EV -. HTTP: ¿puede ver el dispositivo? .-> TR
    AU & TR & EV & RD & IN --> DB[(PostgreSQL 16<br/>reglas RN en triggers)]
    EV --> ST[(volumen local / S3)]
```

| Servicio | Responsabilidad | Routers | Tablas de las que es dueño (escribe) |
|---|---|---|---|
| `auth` | Inicio de sesión, emisión del JWT | `auth` | — (solo lee `usuario`, `rol`) |
| `trazabilidad` | Núcleo: lotes, dispositivos y su ciclo de vida, evaluaciones, cierres, transferencias, solicitudes, catálogos | `dispositivos`, `transferencias`, `solicitudes`, `catalogos` | `lote`, `recepcion`, `dispositivo`, `historial_estado`, `evaluacion_tecnica`, `cierre_trazabilidad`, `transferencia`, `transferencia_detalle`, `solicitud_recoleccion` |
| `evidencias` | Archivos de respaldo (fotos, actas) en volumen local o S3 | `evidencias` | `evidencia` |
| `red` | Escenarios de red y flujo máximo / corte mínimo (Edmonds-Karp) | `red` | `resultado_flujo`, `resultado_flujo_arista` |
| `indicadores` | Reportes de solo lectura: dashboard y resumen público | `indicadores`, `publico` | — (solo lectura) |
| `gateway` | Punto único de entrada, enrutamiento por prefijo, salud y documentación por servicio | `gateway/nginx.conf` | — |

Cada servicio tiene **su propia imagen** (`microservicios/<servicio>/Dockerfile`) con solo su código
más un núcleo común pequeño (conexión, JWT y manejo de errores). Su punto de entrada
(`backend/servicios/<servicio>.py`) crea la app con los routers de su dominio mediante `app/fabrica.py`. El manejo de errores (409 por reglas de negocio y concurrencia,
422 por restricciones) es el mismo en todos.

## 2. Patrones aplicados

- **Descomposición por dominio** (bounded contexts): cada servicio agrupa los casos de uso de un
  área del negocio y puede desplegarse, reiniciarse y escalarse por separado.
- **API Gateway**: el cliente conoce una sola URL (`http://localhost:8000`). El frontend y las rutas
  no cambiaron respecto al monolito.
- **Autenticación sin estado (JWT)**: `auth` emite el token y cada servicio lo valida por su cuenta
  con la clave compartida `JWT_SECRET`; no hay que llamar a `auth` en cada petición.
- **Comunicación síncrona entre servicios (HTTP/REST)**: `evidencias` no es dueño de los
  dispositivos; antes de listar, subir o descargar una evidencia pregunta a `trazabilidad`
  (`GET /dispositivos/{id}`) reenviando el token del usuario, así la regla RN-07 (un generador solo
  ve lo de su organización) se evalúa en un único lugar (`app/clientes.py`).
- **Descubrimiento de servicios por DNS**: en la red `interna` de Compose cada servicio se alcanza por
  su nombre (`http://trazabilidad:8000`).
- **Escalado horizontal y balanceo**: un servicio puede tener varias réplicas
  (`docker compose up -d --scale trazabilidad=3`); el gateway vuelve a resolver el DNS cada 10 s y
  reparte las peticiones entre ellas (*round robin*). Funciona porque los servicios no guardan estado
  en memoria: la sesión va en el JWT y los datos en la base.
- **Health checks**: cada contenedor expone `/health`; Compose arranca el gateway solo cuando los
  cinco servicios están sanos, y `evidencias` espera a `trazabilidad`.
- **Configuración externa (12-factor)**: todo por variables de entorno desde `.env`; la imagen no
  contiene secretos (`.dockerignore` excluye `.env`).
- **Aislamiento de fallos**: si `trazabilidad` se cae, `evidencias` responde 503 con un mensaje claro
  y `auth`, `red` e `indicadores` siguen atendiendo (ver sección 5).

## 3. Decisión: base de datos compartida con dueño por tabla

El patrón ideal es *una base por servicio*. No se aplicó aquí de forma deliberada:

- Las reglas de negocio RN-02 a RN-09 son **triggers y funciones** de PostgreSQL que cruzan tablas
  (un cambio de estado de `dispositivo` valida su `lote`, escribe `historial_estado`, audita, etc.).
  Partir la base obligaría a reimplementarlas en Python con transacciones distribuidas (sagas) y
  perder las garantías ACID probadas en `database/tests/05_acid.sql` y `05_concurrencia.sh`.
- El volumen del proyecto no justifica el costo operativo de cinco bases.

Mitigación: **cada tabla tiene un único servicio dueño que escribe en ella** (tabla de la sección 1);
los demás solo leen. Es el paso intermedio habitual al migrar un monolito (*shared database* →
*database per service*). Si un dominio creciera (p. ej. `evidencias`), es el primer candidato a
llevarse sus tablas a una base propia, porque ya solo se comunica con `trazabilidad` por HTTP.

## 4. Cómo se ejecuta

```bash
cp .env.example .env                      # DB_PASSWORD y JWT_SECRET
docker compose up -d --build              # db, 5 servicios, gateway, frontend
docker compose ps
cd backend && DEMO_PASSWORD='...' python -m scripts.set_demo_passwords
```

- API: <http://localhost:8000> · Frontend: <http://localhost:8080>
- Salud por servicio: `/salud/auth`, `/salud/trazabilidad`, `/salud/evidencias`, `/salud/red`, `/salud/indicadores`
- Documentación OpenAPI de cada servicio: `/docs/<servicio>`
- Desarrollo sin contenedores: el monolito sigue disponible (`uvicorn app.main:app --reload` con
  `docker compose up -d db`); es la misma base de código.

## 5. Verificación

| Prueba | Resultado |
|---|---|
| `pytest` en modo monolito (en proceso) | 41 pasan |
| `pytest` contra el gateway (`API_URL=http://localhost:8000`) | 40 pasan, 1 omitida (cambia la configuración dentro del proceso, no aplica por HTTP) |
| Salud de los 5 servicios y del gateway | `{"status":"ok","servicio":...}` en cada uno |
| Llamada entre servicios | Los logs de `trazabilidad` registran `GET /dispositivos/{id}` desde la IP de `evidencias` |
| Escalado `--scale trazabilidad=3` | 10 peticiones repartidas 3 / 4 / 3 entre las réplicas, sin reiniciar el gateway |
| Caída de `trazabilidad` | `evidencias` → 503 «El servicio de trazabilidad no está disponible»; `indicadores` y `red` siguen respondiendo; al reiniciar, todo vuelve a 200 |

## 6. Camino a la nube (AWS)

El mismo diseño se lleva a **Amazon ECS con Fargate**: cada servicio publica su imagen en
su repositorio de **ECR** (`ecoraee/<servicio>`) y es un *ECS Service* con su *task definition* y su
propia versión, el **Application Load Balancer**
reemplaza al gateway nginx con reglas por ruta, la base pasa a **RDS PostgreSQL** y las evidencias a
**S3** (`STORAGE_BACKEND=s3`, rol IAM de la tarea, sin llaves).
