# Documento maestro · EcoRAEE Cloud

Guía completa del Proyecto Integrador de quinto semestre (UIDE): qué es el sistema, cómo está
organizado el repositorio, qué hace cada parte y **qué se cubrió en cada materia**, con el lugar
exacto donde está cada entregable y cómo demostrarlo.

> Este documento resume y conecta todo lo demás. El detalle técnico vive en los documentos que se
> enlazan en cada sección; si algo cambia, se actualiza aquí el resumen y allá el detalle.

**Estado al 2026-12-14:** sistema completo, probado en local y **desplegado en AWS** como
microservicios en ECS Fargate (<https://d18beayjd8blua.cloudfront.net>). Pendiente: la revisión final
del equipo de los borradores de Innovación y Arquitectura Empresarial.

## Índice

1. [Qué es EcoRAEE Cloud](#1-qué-es-ecoraee-cloud)
2. [Cómo está organizado el proyecto](#2-cómo-está-organizado-el-proyecto)
3. [Arquitectura del sistema](#3-arquitectura-del-sistema)
4. [El sistema, pantalla por pantalla](#4-el-sistema-pantalla-por-pantalla)
5. [Lo que se cubrió en cada materia](#5-lo-que-se-cubrió-en-cada-materia)
   - [5.1 Matemática Discreta](#51-matemática-discreta)
   - [5.2 Sistemas de Gestión de Bases de Datos](#52-sistemas-de-gestión-de-bases-de-datos)
   - [5.3 Arquitectura en la Nube para TI](#53-arquitectura-en-la-nube-para-ti)
   - [5.4 Innovación en la Sociedad](#54-innovación-en-la-sociedad)
   - [5.5 Arquitectura Empresarial e Industrial](#55-arquitectura-empresarial-e-industrial)
6. [Cómo se conectan las materias](#6-cómo-se-conectan-las-materias)
7. [Pruebas y evidencias](#7-pruebas-y-evidencias)
8. [Cómo levantarlo y demostrarlo](#8-cómo-levantarlo-y-demostrarlo)
9. [Estado y pendientes](#9-estado-y-pendientes)
10. [Glosario](#10-glosario)

---

## 1. Qué es EcoRAEE Cloud

### 1.1 El problema

Los **RAEE** (residuos de aparatos eléctricos y electrónicos: laptops, monitores, celulares,
impresoras…) suelen gestionarse con hojas de cálculo, registros sueltos y mensajes informales. Con
eso no se sabe de dónde viene cada equipo, en qué estado está, quién lo tiene ni a dónde terminó, y
tampoco cuánta capacidad tiene la red para moverlos. El resultado: duplicados, equipos perdidos y
decisiones con información incompleta.

### 1.2 La solución

EcoRAEE Cloud es una **plataforma web de trazabilidad** para una red de economía circular. Cada
equipo tiene un identificador único y un historial completo, desde que el generador lo registra
hasta su destino final: reacondicionado y donado, reciclado o enviado a disposición controlada.
Además, la plataforma **modela la red de centros como un grafo** y calcula cuánto puede mover y
dónde se atasca.

### 1.3 El escenario (datos sintéticos)

Una red universitaria con dos centros de acopio (Campus Norte y Campus Sur), un taller de
reacondicionamiento, una planta de reciclaje, un sitio de disposición controlada y dos
beneficiarias (una fundación y una escuela rural). **Todos los datos son ficticios**: organizaciones
"(demo)" y usuarios `@demo.local` con la contraseña `ecoraee123`.

### 1.4 El ciclo de vida de un equipo

```mermaid
stateDiagram-v2
  [*] --> REGISTRADO: el generador lo registra
  REGISTRADO --> RECOLECTADO: el acopio lo recibe
  RECOLECTADO --> EVALUADO: el técnico lo evalúa (RN-02)
  EVALUADO --> REACONDICIONAMIENTO: reutilizable
  EVALUADO --> RECICLAJE: reciclable
  EVALUADO --> DISPOSICION: no recuperable
  REACONDICIONAMIENTO --> ASIGNADO: se dona (RN-04)
  RECICLAJE --> VALORIZADO: material recuperado
  ASIGNADO --> CERRADO: cierre con evidencia (RN-08)
  VALORIZADO --> CERRADO
  DISPOSICION --> CERRADO
  CERRADO --> [*]
```

Solo la función `fn_cambiar_estado` de la base puede cambiar el estado, y cada cambio queda en
`historial_estado` con fecha, responsable y observación.

### 1.5 Los ocho roles

| Rol | Qué hace en el sistema |
|---|---|
| Generador | Registra equipos y lotes, pide recolección o entrega; solo ve lo de su organización |
| Operador de centro | Recibe lotes, programa solicitudes, sube evidencias de recepción |
| Técnico evaluador | Evalúa y clasifica equipos (el único rol que puede, RN-02) |
| Coordinador logístico | Transferencias entre centros, cierres, análisis de red |
| Reacondicionador | Avanza los equipos por la ruta de tratamiento |
| Entidad beneficiaria | Rol creado; su vista propia es trabajo futuro (brecha B15) |
| Comité de arquitectura | Consulta en solo lectura (auditoría) |
| Administrador | Gestión general (no evalúa) |

### 1.6 Reglas de negocio

| Regla | Qué exige | Dónde se hace cumplir |
|---|---|---|
| RN-01 | Identificador único e historial de estados | `UNIQUE` en la serie, `historial_estado`, `fn_cambiar_estado` |
| RN-02 | Solo un técnico autorizado evalúa | trigger `evaluacion_solo_tecnico` |
| RN-03 | Una transferencia no se cierra sin origen, destino, responsable y acta | `sp_ejecutar_transferencia` |
| RN-04 | Un equipo no recuperable no se dona | trigger `dispositivo_reglas` |
| RN-05 | Lo transferido no supera la capacidad de la arista | `sp_ejecutar_transferencia`, trigger `flujo_dentro_de_capacidad` |
| RN-06 | El inventario de origen y destino cambia en una sola transacción | `sp_ejecutar_transferencia` |
| RN-07 | Las evidencias solo se ven según rol y propósito | `backend/app/routers/evidencias.py` |
| RN-08 | El cierre exige destino final y evidencia | `sp_cerrar_trazabilidad` |
| RN-09 | Una sola solicitud activa por lote, hacia un acopio activo | trigger `solicitud_al_crear` |

Las reglas viven **en la base de datos**, no solo en la pantalla, así que no se pueden saltar. Si
alguien intenta romper una, la API responde 409 con el código de la regla (por ejemplo, `RN-02: …`).

---

## 2. Cómo está organizado el proyecto

```
ecoraee-cloud/
├── docker-compose.yml     Toda la plataforma en contenedores (8 servicios)
├── gateway/               API Gateway (nginx): única puerta de entrada a la API
├── backend/               API en Python (FastAPI)
│   ├── app/               Código de la API
│   │   ├── routers/       Un archivo por área: auth, dispositivos, evidencias, red, ...
│   │   ├── main.py        Monolito: todos los routers juntos (desarrollo y pruebas)
│   │   ├── fabrica.py     Crea cada app: CORS, manejo de errores, /health
│   │   ├── clientes.py    Llamada HTTP entre servicios (evidencias → trazabilidad)
│   │   ├── deps.py        Autenticación JWT y permisos por rol
│   │   ├── db.py          Conexiones a PostgreSQL
│   │   └── storage.py     Archivos de evidencia: carpeta local o Amazon S3
│   ├── servicios/         Punto de entrada de cada microservicio
│   ├── tests/             41 pruebas automáticas de la API (pytest)
├── frontend/              Interfaz web (React + Vite)
│   └── src/
│       ├── landing/       Página pública y pantalla de acceso
│       ├── App.jsx        Sistema: pestañas, dispositivos, lotes, red (listas paginadas de 10 en 10)
│       ├── Extras.jsx     Evidencias, cierre, transferencias y actas
│       ├── Previsualizacion.jsx  Visor de fotos/PDF y vista previa antes de subir
│       ├── Solicitudes.jsx       Solicitudes de recolección/entrega
│       ├── Indicadores.jsx       Dashboard
│       └── ui.jsx         Piezas compartidas (avisos, campos, paginación, ...)
├── database/              Base de datos PostgreSQL
│   ├── init/              Scripts que crean la base desde cero (01 a 09)
│   ├── tests/             Pruebas SQL: reglas, vistas, ACID, concurrencia
│   ├── optimizacion/      Medición de planes antes/después de índices
│   └── respaldo/          Respaldo y simulacro de recuperación
├── microservicios/        Un Dockerfile por servicio: auth, trazabilidad, evidencias, red, indicadores
├── math/                  Algoritmo de flujo máximo y comparación de escenarios
├── docs/                  Documentación por materia (este documento incluido)
├── innovation/            Análisis social, ético y ambiental; pitch en inglés
├── evidence/              Salidas de pruebas y capturas, por materia
└── infrastructure/        Despliegue en AWS: CloudFormation, CodeBuild y carga de la base
```

### 2.1 Qué hace cada carpeta

| Carpeta | Función | Materia principal |
|---|---|---|
| `database/` | Crea la base completa (tablas, catálogos, reglas, vistas, índices) y la prueba | Bases de Datos |
| `math/` | Implementa y prueba el algoritmo de flujo máximo / corte mínimo | Matemática Discreta |
| `backend/` | Expone todo como API REST con seguridad por rol | Integración, Nube |
| `frontend/` | La aplicación que usan las personas | Integración |
| `gateway/` + `docker-compose.yml` | Arquitectura de microservicios | Nube |
| `docs/arquitectura_empresarial/` | TOGAF: AS-IS, TO-BE, brechas, roadmap, ARB | Arquitectura Empresarial |
| `innovation/` | Actores, ética, intervención, escenarios, pitch | Innovación |
| `docs/` (raíz) | Memoria técnica, plan de pruebas, matriz de trazabilidad, este documento | Integración |
| `evidence/` | Pruebas ejecutadas y capturas que respaldan cada requisito | Todas |

### 2.2 Tecnologías

| Capa | Tecnología | Por qué |
|---|---|---|
| Interfaz | React 19, Vite 8, GSAP 3 | Componentes simples; animación en la página pública |
| API | FastAPI, Pydantic, PyJWT, bcrypt, boto3 | Rápida, documentación automática (`/docs`), validación de datos |
| Datos | PostgreSQL 16, psycopg 3 con SQL explícito (sin ORM) | Transacciones ACID, triggers, control total de las consultas |
| Matemática | Python estándar | El algoritmo está programado a mano, sin librerías de grafos |
| Contenedores | Docker, Docker Compose, nginx | Microservicios y despliegue reproducible |
| Pruebas | pytest, httpx, moto (S3 simulado), scripts SQL | Pruebas automáticas que se pueden repetir |
| Nube | AWS: ECS Fargate, ECR, ALB, CloudFront, RDS PostgreSQL Multi-AZ, S3, Cloud Map, IAM, Secrets Manager, CloudWatch, CloudFormation, CodeBuild | Microservicios administrados, sin servidores que mantener; todo como código |

---

## 3. Arquitectura del sistema

### 3.1 Vista general (microservicios)

```mermaid
flowchart LR
    U[Navegador] -->|:8080| FE[frontend<br/>React servido por nginx]
    U -->|:8000| GW[gateway<br/>nginx]
    GW -->|/auth| AU[auth]
    GW -->|/lotes /dispositivos<br/>/transferencias /solicitudes<br/>/catalogos| TR[trazabilidad]
    GW -->|/evidencias| EV[evidencias]
    GW -->|/red| RD[red]
    GW -->|/indicadores /publico| IN[indicadores]
    EV -. HTTP: ¿puede ver el dispositivo? .-> TR
    AU & TR & EV & RD & IN --> DB[(PostgreSQL 16<br/>reglas en triggers)]
    EV --> ST[(archivos: volumen local o S3)]
    RD --> M[math/flujo_maximo.py]
```

| Servicio | Responsabilidad |
|---|---|
| `auth` | Inicio de sesión y emisión del token JWT |
| `trazabilidad` | Núcleo del negocio: lotes, dispositivos, evaluaciones, cierres, transferencias, solicitudes, catálogos |
| `evidencias` | Fotos y actas (local o S3); antes de mostrar una evidencia pregunta a `trazabilidad` si el usuario puede ver el equipo |
| `red` | Escenarios de la red y cálculo de flujo máximo / corte mínimo |
| `indicadores` | Dashboard y resumen público (solo lectura) |
| `gateway` | Reparte cada ruta a su servicio; el frontend solo conoce una URL |
| `frontend` | La aplicación web compilada |
| `db` | PostgreSQL con todas las reglas de negocio |

Decisiones clave (detalle en [`arquitectura_microservicios.md`](arquitectura_microservicios.md)):

- **Una imagen por servicio** (`microservicios/<servicio>/Dockerfile`), con solo su código y el núcleo
  común; cada una se versiona y se actualiza por separado.
- **JWT sin estado:** cada servicio valida el token por su cuenta, sin preguntarle a `auth`.
- **Base compartida con dueño por tabla:** cada tabla la escribe un solo servicio. No se partió en
  cinco bases porque las reglas RN-02 a RN-09 son triggers que cruzan tablas; partirla obligaría a
  reescribirlas y perder las garantías ACID.
- **Escalado horizontal:** `docker compose up -d --scale trazabilidad=3` y el gateway reparte entre
  las réplicas solo, sin reiniciarse.
- **Aislamiento de fallos:** si `trazabilidad` se cae, `evidencias` responde 503 con un mensaje claro
  y los demás servicios siguen atendiendo.
- El **monolito** (`uvicorn app.main:app`) sigue disponible para desarrollar; es el mismo código.

### 3.2 Qué pasa cuando alguien usa el sistema

Ejemplo: un técnico abre una evidencia de un equipo.

1. El navegador pide `GET /dispositivos/15/evidencias` al gateway (`:8000`) con su token JWT.
2. El gateway reconoce la ruta y la manda al servicio `evidencias`.
3. `evidencias` valida el token y el rol, y le pregunta a `trazabilidad` por HTTP si ese usuario
   puede ver el equipo 15 (un generador solo ve los de su organización, RN-07).
4. Si puede, consulta la lista en PostgreSQL y la devuelve.
5. Al pulsar "ver", pide la URL de acceso (`/evidencias/{id}/acceso`): con S3 es una URL firmada que
   caduca en 5 minutos; en local es una ruta protegida con el token. El visor muestra la foto o el
   PDF y permite descargarlo.

### 3.3 Seguridad

- Contraseñas con **bcrypt**; sesión con **JWT** que expira.
- **Permisos por rol en cada endpoint** (`require_roles`); el frontend solo oculta pestañas, quien
  decide es el backend.
- Archivos validados por su **contenido real** (no por la extensión) y con límite de 5 MB.
- La página pública solo muestra **agregados**, nunca datos de personas o equipos.
- Secretos en `.env`, fuera del repositorio; en AWS los genera y guarda **Secrets Manager** y las
  tareas usan **roles IAM** (S3 sin llaves en el código, probado en CP-11).
- Cada cambio importante queda en la tabla `auditoria` (quién, cuándo, qué).

---

## 4. El sistema, pantalla por pantalla

| Pantalla | Quién la ve | Qué permite |
|---|---|---|
| **Página principal** (pública) | Cualquiera | Explica el proyecto, muestra cifras agregadas en vivo y la red de centros animada |
| **Acceso** | Cualquiera | Iniciar sesión con correo y contraseña |
| **Indicadores** | Admin, coordinador, operador, técnico, comité | Equipos por estado, categoría, centro y destino; tasas de reutilización y reciclaje; cuellos de botella |
| **Dispositivos** | Todos menos beneficiaria | Lista de todos los equipos, **paginada de 10 en 10**, con filtro por estado. Al elegir uno se abre su **hoja de detalle**: datos, historial completo, evaluación técnica, cambio de estado, **evidencias con previsualización**, corrección de datos y cierre de trazabilidad |
| **Lotes** | Igual que Dispositivos | Registrar un lote con varios equipos en una sola operación y recibirlo en un acopio. Lista **paginada de 10 en 10** |
| **Solicitudes** | Generador, operador, coordinador, admin, comité | Pedir recolección o avisar entrega de un lote; programar fecha; cancelar. **Lista paginada de 10 en 10** con flechas y números |
| **Transferencias** | Coordinador, admin | Mover equipos entre centros. Cada transferencia necesita un acta: la **ventana de actas** permite ver, descargar y subir actas con vista previa antes de ejecutarla |
| **Red de flujo** | Coordinador, admin, comité | Elegir un escenario y calcular el flujo máximo; muestra el grafo con aristas saturadas y el corte mínimo |

### 4.1 Evidencias: previsualización, vista y descarga

En todos los lugares donde se suben o se consultan documentos y fotos:

- **Antes de subir:** al elegir el archivo aparece una tarjeta con miniatura (o ficha de PDF),
  nombre y tamaño. Se puede abrir en grande o quitar. Si el tipo o el peso no son válidos se avisa
  antes de enviarlo, con las mismas reglas que aplica el backend (JPG, PNG, WEBP o PDF; máximo 5 MB).
- **Para consultar:** el botón del ojo abre el **visor** en una ventana modal con la foto o el PDF
  completo y los botones **Descargar** y **Abrir en pestaña nueva**.
- Aplica a las evidencias del equipo (recepción, evaluación, cierre), a la evidencia elegida para el
  cierre y a las actas de transferencia (ruta `GET /transferencias/{id}/evidencias`).

Código: [`frontend/src/Previsualizacion.jsx`](../frontend/src/Previsualizacion.jsx).

---

## 5. Lo que se cubrió en cada materia

Cada materia tiene su código de objetivo (OE-xx) y sus requisitos (RF-xx). La trazabilidad
completa (requisito → componente → prueba → evidencia) está en
[`matriz_trazabilidad.md`](matriz_trazabilidad.md).

### 5.1 Matemática Discreta

**Objetivo (OE-MD):** formalizar las reglas del negocio con lógica y relaciones, y modelar la red de
centros como un grafo para calcular flujo máximo y corte mínimo.

| Requisito | Qué se hizo | Dónde está |
|---|---|---|
| RF-MD-01 Lógica proposicional | Las reglas RN-02, RN-03, RN-04, RN-05, RN-08 y RN-09 escritas como proposiciones, con tablas de verdad y su implementación | [`matematicas/formalizacion_y_red.md`](matematicas/formalizacion_y_red.md) §4 |
| RF-MD-02 Conjuntos, funciones y relaciones | Conjuntos del dominio (estados, roles, centros…), funciones y relaciones: transición de estados δ ⊆ E × E, compatibilidad clasificación–destino, cierre, acceso a evidencias | mismo documento §1–3; la relación δ está cargada en la tabla `transicion_estado` |
| RF-MD-03 Grafo dirigido con capacidades | La red como G = (V, E, c): 7 centros, aristas con capacidad en kg/mes; fuentes y sumideros por grado | §5; tablas `escenario_red`, `arista_red` |
| RF-MD-04 Flujo máximo y corte mínimo | **Edmonds-Karp** (Ford-Fulkerson con BFS) programado a mano, con súper-fuente y súper-sumidero, y cálculo del corte mínimo; resuelto a mano para el escenario base | [`math/flujo_maximo.py`](../math/flujo_maximo.py); §6 |
| RF-MD-05 Comparación de escenarios | Tres escenarios comparados con el mismo algoritmo | [`math/comparar_escenarios.py`](../math/comparar_escenarios.py) → [`math/resultados/comparacion_escenarios.md`](../math/resultados/comparacion_escenarios.md) |

**Cómo funciona el algoritmo:** busca con BFS el camino más corto con capacidad libre de la fuente
al sumidero, envía por él tanto flujo como permite su arista más chica (el cuello de botella),
actualiza el grafo residual (incluidas las aristas en reversa, que permiten deshacer decisiones) y
repite hasta que no hay camino. Los nodos que el último BFS alcanzó definen el corte mínimo.
Complejidad O(V·E²).

**Resultados:**

| Escenario | Flujo máximo (kg/mes) | Corte mínimo | Variación |
|---|---:|---:|---:|
| Base | 105 | 105 | — |
| Ampliado | 150 | 150 | +42,9 % |
| Falla del taller | 45 | 45 | −57,1 % |

**Cómo se demuestra que es correcto:**

- **Teorema de flujo máximo – corte mínimo:** en los tres escenarios el flujo y la capacidad del
  corte coinciden, lo que certifica el resultado.
- **Cálculo a mano** del escenario base en el documento (da 105).
- **6 pruebas automáticas** (`math/test_flujo_maximo.py`), entre ellas el ejemplo clásico de Cormen
  (flujo 23) y una red sin camino (flujo 0).

**Conclusión de negocio:** el taller de reacondicionamiento es el cuello de botella y un punto único
de falla; si falla, la red pierde más de la mitad de su capacidad. Conviene un segundo taller antes
que más acopios.

**Dónde se ve en el sistema:** pestaña **Red de flujo** (también en la página pública). La API
(`POST /red/escenarios/{id}/flujo`) lee el grafo de la base, ejecuta el algoritmo y guarda el
resultado en `resultado_flujo` y `resultado_flujo_arista`.

**Estado:** 5 de 5 requisitos cumplidos con evidencia.

### 5.2 Sistemas de Gestión de Bases de Datos

**Objetivo (OE-BD):** una base de datos normalizada, transaccional, íntegra y optimizada.

| Requisito | Qué se hizo | Dónde está |
|---|---|---|
| RF-BD-01 Modelos EER, relacional y físico | Modelo conceptual con elementos extendidos, modelo lógico y físico en PostgreSQL 16; diccionario de las 25 tablas | [`base_datos/modelo_datos.md`](base_datos/modelo_datos.md), [`base_datos/diccionario_datos.md`](base_datos/diccionario_datos.md) |
| RF-BD-02 Tablas, claves e integridad | 25 tablas con claves primarias y foráneas, `UNIQUE`, `CHECK` y `NOT NULL` | `database/init/01_ddl.sql` |
| RF-BD-03 Normalización | 1FN, 2FN, 3FN/BCNF justificadas, con las excepciones de redundancia controlada explicadas | [`base_datos/informe_normalizacion_indices.md`](base_datos/informe_normalizacion_indices.md) §1 |
| RF-BD-04 Consultas y vistas | 5 vistas: `v_trazabilidad_dispositivo`, `v_inventario_centro`, `v_historial_detallado`, `v_ultimo_flujo_escenario`, `v_cuellos_botella`; joins y subconsultas en la API | `database/init/07_vistas.sql` |
| RF-BD-05 Funciones, procedimientos y triggers | `fn_cambiar_estado`, `sp_crear_transferencia`, `sp_ejecutar_transferencia`, `sp_cerrar_trazabilidad`; triggers de reglas (RN-02, RN-04, RN-05, RN-09) y de auditoría | `03_funciones.sql`, `06_reglas.sql`, `09_solicitudes.sql` |
| RF-BD-06 Índices y planes | 10 índices secundarios y medición antes/después con volumen sintético: el historial de un equipo pasa de 15,0 ms (Seq Scan) a 0,006 ms (Index Scan) | `08_indices.sql`, `database/optimizacion/comparacion_planes.sql` (CP-06) |
| RF-BD-07 ACID, concurrencia y recuperación | Atomicidad, consistencia y rollback probados; dos sesiones en paralelo (bloqueo de fila, `lock_timeout`, interbloqueo); respaldo con `pg_dump` y simulacro de falla y recuperación | `database/tests/05_acid.sql`, `05_concurrencia.sh`, `database/respaldo/`, [`base_datos/pruebas_acid.md`](base_datos/pruebas_acid.md) |

**Cómo se integra con la aplicación:** la API usa **SQL explícito con parámetros** (nunca concatena
valores, lo que evita inyección SQL). Una conexión por petición; si algo falla, la transacción se
revierte entera. Si dos usuarios tocan el mismo registro, la base espera como máximo 3 segundos y la
API responde 409 pidiendo reintentar, sin dejar cambios a medias (ADR-11).

**Cómo demostrarlo:** las salidas de cada prueba están en `evidence/base_datos/`; se pueden repetir
con los comandos de la sección 8.

**Entrega aparte (SQL Server):** la entrega final de la materia se rehízo en SQL Server en una
carpeta fuera del repositorio (`~/Documents/BDD/ProyectoIntegrador_Final`): scripts 01 a 11 (DDL,
datos, pruebas, consultas, vistas, funciones, procedimientos, triggers, optimización con 5 000
equipos, concurrencia y respaldo), modelo EER en draw.io e informe PDF.

**Estado:** 7 de 7 requisitos cumplidos con evidencia.

### 5.3 Arquitectura en la Nube para TI

**Objetivo (OE-CL):** desplegar en la nube con seguridad, costos controlados e infraestructura como
código.

**Lo que ya está hecho:**

| Tema visto en clase | Qué se hizo | Dónde está |
|---|---|---|
| Contenedores | API, gateway, frontend y base en Docker; una imagen por microservicio, con usuario sin privilegios y health check | `microservicios/*/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` |
| Microservicios | La API se partió en 5 servicios por dominio, con comunicación HTTP entre ellos | `backend/servicios/`, [`arquitectura_microservicios.md`](arquitectura_microservicios.md) |
| API Gateway | nginx reparte cada ruta a su servicio, con salud y documentación por servicio | `gateway/nginx.conf` |
| Escalabilidad | Réplicas con `--scale` y balanceo *round robin* (probado: 10 peticiones repartidas 3/4/3) | ídem |
| Disponibilidad | Health checks, reinicio automático, aislamiento de fallos (probado tumbando un servicio) | ídem |
| Configuración externa | Todo por variables de entorno; la imagen no contiene secretos | `.env.example`, `.dockerignore` |
| Almacenamiento de objetos | Evidencias en S3 con URL firmada y rol IAM (probado con S3 simulado) | `backend/app/storage.py`, `test_almacenamiento_s3_con_moto` |

**Despliegue en AWS (2026-12-14):** el equipo eligió **ECS Fargate** (en lugar de las EC2 con Auto
Scaling del ADR-10 original) porque cada microservicio corre como su propio servicio, igual que en la
actividad de clase, y **RDS Multi-AZ** como en el diagrama. Todo en `infrastructure/`:

```mermaid
flowchart LR
    U[Navegador] -->|HTTPS| CF[CloudFront]
    CF -->|"/"| S3F[(S3 frontend<br/>privado, OAC)]
    CF -->|"/api/*"| ALB[ALB por rutas]
    ALB --> A[auth] & T[trazabilidad] & E[evidencias] & R[red] & I[indicadores]
    E -->|Cloud Map| T
    A & T & E & R & I --> DB[(RDS PostgreSQL<br/>Multi-AZ)]
    E -->|rol IAM| S3E[(S3 evidencias)]
```

| Tema visto en clase | Cómo quedó en AWS | Prueba |
|---|---|---|
| Red (VPC) | 2 zonas, subredes públicas (ALB, NAT) y privadas (servicios, RDS); SG-ALB → SG-App → SG-RDS | CP-10: RDS no es alcanzable desde internet |
| Contenedores y registro | Un repositorio de **ECR** por microservicio (`ecoraee/<servicio>`) con escaneo de vulnerabilidades (30 → 7 tras aplicar parches) | `evidence/nube/CP-12_iac.md` |
| Microservicios | 5 servicios **ECS Fargate**; el **ALB** hace de API Gateway (12 reglas por ruta, `/salud/<servicio>`); **Cloud Map** para que evidencias encuentre a trazabilidad | `pruebas_api_nube.txt`: 39 aprobadas |
| Base de datos administrada | **RDS PostgreSQL 16 Multi-AZ**, cifrada, privada, con respaldo; cargada con los mismos scripts de `database/init/` | CP-09 contra RDS |
| Almacenamiento | Frontend en **S3 privado** servido por **CloudFront** (HTTPS); evidencias en S3 con URL prefirmada | captura del visor desde S3 |
| Seguridad (IAM) | Roles por tarea con mínimo privilegio; secretos en **Secrets Manager**; ninguna llave en el código | CP-11: 7 acciones denegadas |
| IaC | 2 pilas de **CloudFormation** (66 recursos) | CP-12 |
| CI/CD | **CodeBuild** → ECR/S3 → ECS; 3 versiones desplegadas sin cortar el servicio (195 de 195 peticiones correctas) | CP-12 |
| Escalabilidad | Escalado automático de trazabilidad (1–3 tareas por CPU); auth con 1 vCPU tras medir que bcrypt saturaba 0,25 vCPU | RNF-01 en AWS |
| Monitoreo | CloudWatch Logs, 4 alarmas, tema SNS y tablero; probado con una caída inyectada | CP-13 |
| Costos | ~USD 5,40 al día prendido; cómo pausarlo o apagarlo en `infrastructure/README.md` | — |

**Estado:** 7 de 7 requisitos cumplidos con evidencia (`evidence/nube/`).

### 5.4 Innovación en la Sociedad

**Objetivo (OE-IN):** evaluar el valor social, ético y ambiental del proyecto y proponer una
intervención.

| Requisito | Qué se hizo | Dónde está |
|---|---|---|
| RF-IN-01 Actores y contexto | Mapa de actores visibles y no visibles, matriz poder–interés, asimetrías de poder, grupos en riesgo de exclusión | [`../innovation/01_actores_y_contexto.md`](../innovation/01_actores_y_contexto.md) |
| RF-IN-02 Top-down vs bottom-up | Comparación aplicada a EcoRAEE y propuesta de modelo híbrido "reglas comunes, operación local" | `innovation/02_top_down_bottom_up.md` |
| RF-IN-03 Ética y riesgos | Privacidad, acceso, propiedad, poder, dependencia tecnológica, justicia ambiental; matriz de riesgos | `innovation/03_etica_y_riesgos.md` |
| RF-IN-04 Intervención con indicadores | Piloto "Red Circular de Barrio": gestores comunitarios, borrado certificado y taller-escuela, voz de las beneficiarias; indicadores ambientales y sociales con fórmula | `innovation/04_intervencion_e_indicadores.md` |
| RF-IN-05 Escenario futuro y pitch | Dos escenarios a 2030 con reflexión crítica; resumen ejecutivo y guion del pitch **en inglés** | `innovation/05_escenario_futuro.md`, `06_executive_summary_and_pitch.md` |

**Lo más importante: el análisis ético cambió el sistema** (criterio global 10):

| Hallazgo | Cambio en el sistema | Estado |
|---|---|:-:|
| Hay generadores sin transporte | Solicitudes de RECOLECCIÓN **o** ENTREGA | implementado |
| Riesgo de exponer datos en lo público | `/publico/resumen` solo con agregados | implementado |
| Evidencias con datos sensibles | Acceso por rol y propósito (RN-07) | implementado |
| Datos personales en equipos donados | RN-10: no donar sin certificado de borrado | propuesto |
| Las beneficiarias no tienen voz | Confirmación de recepción como parte del cierre | propuesto |

**Estado:** los 5 documentos están completos como borrador; el equipo debe revisarlos e integrarlos
con su diagnóstico de campo.

### 5.5 Arquitectura Empresarial e Industrial

**Objetivo (OE-AE):** describir las arquitecturas de negocio, información, aplicaciones y tecnología
con TOGAF, y gobernar su evolución.

| Requisito | Qué se hizo | Dónde está |
|---|---|---|
| RF-AE-01 Contexto y capacidades | TOGAF frente a Zachman, fases del ADM, motivadores, propuesta de valor, principios, mapa de capacidades con nivel de madurez | [`arquitectura_empresarial/01_marco_contexto_capacidades.md`](arquitectura_empresarial/01_marco_contexto_capacidades.md) |
| RF-AE-02 / 03 AS-IS, TO-BE y BPMN | Situación actual con sus problemas; proceso objetivo de punta a punta en BPMN | `02_as_is.md`, `03_to_be.md` |
| RF-AE-04 Vistas | Vistas de negocio, información, aplicaciones y tecnología | `03_to_be.md` |
| RF-AE-05 Brechas | Análisis AS-IS → TO-BE, dependencias y riesgos de la transición | `04_brechas_roadmap_gobierno.md` |
| RF-AE-06 Hoja de ruta y gobierno | Roadmap, Architecture Review Board, 11 decisiones de arquitectura (ADR) y métricas; acta de la sesión ARB-01 | `04_brechas_roadmap_gobierno.md`, `05_acta_arb.md` |

**Decisiones de arquitectura (ADR) más relevantes:**

| ADR | Decisión | Por qué |
|---|---|---|
| ADR-01 | PostgreSQL como única fuente transaccional | Relaciones fuertes y transacciones ACID |
| ADR-02 | Reglas de negocio en la base | No se pueden saltar; un solo lugar |
| ADR-03 | SQL explícito, sin ORM | Control de consultas y planes |
| ADR-04 | JWT sin estado | La API escala sin estado compartido (hizo posibles los microservicios) |
| ADR-05 | Evidencias en S3 con URL firmada | La base no crece; sin llaves en el código |
| ADR-06 | Edmonds-Karp para el flujo máximo | Cota polinomial, fácil de verificar |
| ADR-08 | Solicitud con RECOLECCIÓN o ENTREGA | Inclusión (sale del análisis ético) |
| ADR-09 | RN-10 de borrado certificado | Propuesta al ARB |
| ADR-11 | `lock_timeout` de 3 s y 409 ante conflictos | Mensaje claro en vez de error 500 |

Los diagramas están en Mermaid, así que GitHub los muestra directamente.

**Estado:** los 6 requisitos completos como borrador; falta que el equipo los integre con lo de los
parciales anteriores y completar la vista tecnológica con lo que se despliegue en AWS.

---

## 6. Cómo se conectan las materias

El proyecto no son cinco trabajos separados, sino uno solo:

```mermaid
flowchart LR
    AE[Arquitectura Empresarial<br/>procesos y reglas RN] --> MD[Matemática Discreta<br/>reglas como proposiciones<br/>red como grafo]
    MD --> BD[Bases de Datos<br/>reglas como triggers<br/>grafo en tablas]
    BD --> NU[Nube<br/>microservicios, contenedores,<br/>despliegue]
    IN[Innovación<br/>análisis ético] -->|cambia el diseño| AE
    IN -->|ENTREGA, agregados, RN-07| BD
    MD -->|cuello de botella| IN
```

1. **Arquitectura Empresarial → entidades y reglas.** El proceso TO-BE define qué entidades existen
   (equipo, lote, solicitud, evaluación, transferencia, evidencia, cierre) y las reglas RN-01 a RN-09.
2. **Matemática Discreta → reglas formales.** Cada regla se escribe como proposición; la relación de
   transiciones es un grafo de estados; la red es un grafo con capacidades.
3. **Bases de Datos → hacer cumplir y guardar.** Las proposiciones se vuelven triggers y
   procedimientos; el grafo se guarda en `arista_red` y los resultados del algoritmo en
   `resultado_flujo`.
4. **Nube → ponerlo en producción.** Microservicios, contenedores y, después, AWS.
5. **Innovación → corregir el rumbo.** El análisis ético agregó la modalidad ENTREGA, limitó lo
   público a agregados y restringió las evidencias por propósito. A su vez, el cuello de botella
   que encontró Matemática (el taller) es la base de la intervención "taller-escuela".

---

## 7. Pruebas y evidencias

| Tipo | Resultado | Dónde |
|---|---|---|
| Pruebas de la API (pytest) | **41 de 41** en monolito; por el gateway de microservicios 40 y 1 omitida (cambia la configuración interna del proceso) | `backend/tests/`; la salida guardada en `evidence/integracion/pytest_api.txt` es del 9 de diciembre (40 pruebas: la 41, de las actas, se agregó después) |
| Algoritmo de flujo máximo | **6 de 6** | `math/test_flujo_maximo.py`, `evidence/integracion/pytest_flujo_maximo.txt` |
| Reglas de negocio en SQL | Todas las reglas RN-02 a RN-09 rechazan lo indebido | `evidence/base_datos/02_reglas.txt`, `04_solicitudes.txt` |
| Vistas e índices | Correctas; planes con Index Scan | `03_vistas_indices.txt`, `CP-06_comparacion_planes.txt` |
| ACID y concurrencia | Atomicidad, rollback, bloqueo de fila, espera acotada, interbloqueo resuelto | `05_acid.txt`, `05_concurrencia.txt` |
| Respaldo y recuperación | Simulacro de falla con recuperación completa | `respaldo_y_recuperacion.txt` |
| Rendimiento | p95 entre 17,7 y 39,8 ms en consultas, 234 ms en el login (bcrypt, intencional); 0 errores en 720 peticiones | `evidence/integracion/RNF-01_rendimiento_api.md` |
| Microservicios | Salud de los 5 servicios, llamada entre servicios, caída y recuperación, escalado 3/4/3 | [`arquitectura_microservicios.md`](arquitectura_microservicios.md) §5 |

**Casos de prueba del documento oficial (CP):**

| Caso | Qué verifica | Estado |
|---|---|:-:|
| CP-01 | Acceso por rol | ✅ |
| CP-02 | Registro de equipo y lote | ✅ |
| CP-03 | Transición de estado inválida rechazada | ✅ |
| CP-04 | Integridad referencial | ✅ |
| CP-05 | Transacción atómica (transferencia) | ✅ |
| CP-06 | Optimización SQL antes/después | ✅ |
| CP-07 / CP-08 | Flujo máximo y corte mínimo | ✅ |
| CP-09 | Algoritmo con datos de la base | ✅ local y RDS |
| CP-10 a CP-13 | Conectividad, IAM, IaC y monitoreo en la nube | ✅ AWS |
| CP-14 | Trazabilidad de punta a punta | ✅ |
| CP-15 | Usabilidad e inclusión | 🟡 perfiles simulados |

Detalle de cada caso en [`plan_pruebas.md`](plan_pruebas.md); índice de archivos en
[`../evidence/README.md`](../evidence/README.md).

**Cobertura de requisitos (46 en total):** 29 cumplidos con evidencia, 17 parciales (borradores de
Innovación y AE que el equipo debe revisar, y no funcionales como usabilidad con usuarios reales o el
inicio de sesión concurrente) y ninguno pendiente.

---

## 8. Cómo levantarlo y demostrarlo

### 8.1 Levantar todo

```bash
cp .env.example .env                       # poner DB_PASSWORD y JWT_SECRET
docker compose up -d --build               # 8 contenedores
cd backend && DEMO_PASSWORD='ecoraee123' python -m scripts.set_demo_passwords
```

- Sistema: <http://localhost:8080> · usuarios `@demo.local`, contraseña `ecoraee123`
  (por ejemplo `admin@demo.local`, `tecnico1@demo.local`, `generador1@demo.local`).
- API: <http://localhost:8000> · documentación por servicio en `/docs/<servicio>`
  (por ejemplo `/docs/trazabilidad`) · salud en `/salud/<servicio>`.
- Apagar sin borrar datos: `docker compose down` (con `-v` se borran los datos).
- **En AWS:** <https://d18beayjd8blua.cloudfront.net> (mismos usuarios demo). Cómo levantarlo,
  pausarlo o apagarlo para no gastar: [`../infrastructure/README.md`](../infrastructure/README.md).

### 8.2 Repetir las pruebas

```bash
cd backend && DEMO_PASSWORD='ecoraee123' pytest -q                                   # API en proceso
cd backend && API_URL=http://localhost:8000 DEMO_PASSWORD='ecoraee123' pytest -q     # por el gateway
cd backend && API_URL=https://d18beayjd8blua.cloudfront.net/api DEMO_PASSWORD='ecoraee123' pytest -q   # contra AWS
cd math && ../backend/venv/bin/pytest -q                                              # algoritmo
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/02_reglas.sql
bash database/tests/05_concurrencia.sh
bash database/respaldo/respaldo_y_recuperacion.sh
```

### 8.3 Guion sugerido para la demostración

1. **Página pública:** el problema, las cifras agregadas y la red animada.
2. **Generador** (`generador1@demo.local`): registra un lote de dos equipos y pide su recolección.
3. **Operador** (`operador1@demo.local`): programa la solicitud y recibe el lote; sube una foto de
   recepción y la previsualiza antes de enviarla.
4. **Técnico** (`tecnico1@demo.local`): evalúa un equipo como reutilizable. Otro rol no puede: la
   API lo rechaza con 403 y, aunque alguien se saltara la API, el trigger de la base lo bloquea
   (RN-02, doble barrera).
5. **Coordinador** (`coordinador1@demo.local`): crea una transferencia, intenta ejecutarla sin acta
   (RN-03 → rechazada), sube el acta desde la ventana de actas y la ejecuta.
6. **Hoja de detalle del equipo:** el historial completo de estados, con responsables y evidencias
   que se pueden ver y descargar.
7. **Red de flujo:** escenario base (105) y "Falla del taller" (45) → el taller es el cuello de
   botella.
8. **Microservicios:** `docker compose ps`, `/salud/<servicio>`, escalar `trazabilidad` a 3 y apagar
   un servicio para mostrar el aislamiento de fallos.
9. **Nube:** abrir la URL de CloudFront, mostrar en la consola de AWS el clúster ECS con sus 5
   servicios, el tablero `EcoRAEE` de CloudWatch y las pilas de CloudFormation.

---

## 9. Estado y pendientes

| Bloque | Estado | Qué falta |
|---|:-:|---|
| Matemática Discreta | ✅ | — |
| Bases de Datos | ✅ | — (entrega SQL Server: nombre del grupo y observaciones de Canvas) |
| Nube | ✅ | Desplegado en AWS con evidencias CP-10..13; apagarlo después de la defensa para no gastar |
| Innovación | 🟡 | Revisión del equipo e integración con su diagnóstico de campo |
| Arquitectura Empresarial | 🟡 | Revisión del equipo; actualizar la vista tecnológica y el ADR-10 con ECS Fargate |
| Integración | ✅ | Memoria técnica: organización del equipo y conclusiones finales |

**Trabajo futuro priorizado:** escalado automático de `auth` y presupuesto en AWS Budgets; RN-10 de borrado certificado; vista y confirmación
de recepción para beneficiarias; prueba con usuarios reales; capacidades reales de la red.

---

## 10. Glosario

| Término | Significado |
|---|---|
| RAEE | Residuos de aparatos eléctricos y electrónicos |
| Trazabilidad | Poder reconstruir todo el recorrido de un equipo: quién, cuándo, dónde y con qué evidencia |
| Lote | Grupo de equipos que un generador entrega de una vez |
| Evidencia | Foto o documento (PDF) que respalda una etapa: recepción, evaluación, transferencia, cierre |
| Acta | Evidencia obligatoria para ejecutar una transferencia entre centros |
| Cierre de trazabilidad | Registro final del destino de un equipo, con evidencia |
| Grafo dirigido | Conjunto de nodos (centros) unidos por aristas con dirección (rutas) |
| Flujo máximo | Lo máximo que puede moverse de las fuentes a los destinos sin superar ninguna capacidad |
| Corte mínimo | Conjunto de rutas cuya capacidad total limita la red: el cuello de botella |
| Edmonds-Karp | Algoritmo de flujo máximo que busca caminos con BFS (búsqueda en anchura) |
| ACID | Atomicidad, consistencia, aislamiento y durabilidad de las transacciones |
| Trigger | Código de la base que se ejecuta solo ante un INSERT/UPDATE/DELETE |
| Índice | Estructura que acelera las búsquedas en una tabla |
| JWT | Token firmado que identifica al usuario en cada petición |
| Microservicio | Servicio pequeño e independiente que atiende un área del negocio |
| API Gateway | Punto único de entrada que reparte las peticiones a cada servicio |
| ECS Fargate | Servicio de AWS que corre contenedores sin administrar servidores |
| ALB | Balanceador de carga de AWS; aquí reparte cada ruta de la API a su microservicio |
| CloudFront | Red de distribución de AWS: un solo dominio HTTPS para el frontend y la API |
| RDS Multi-AZ | Base de datos administrada con una copia en espera en otra zona de disponibilidad |
| CloudFormation | Infraestructura como código: plantillas que crean los recursos de AWS |
| CI/CD | Construir y desplegar automáticamente cada versión (aquí con CodeBuild) |
| TOGAF / ADM | Marco de arquitectura empresarial y su método por fases |
| AS-IS / TO-BE | Situación actual / situación objetivo |
| ADR | Registro de una decisión de arquitectura con alternativas y justificación |
| ARB | Comité que revisa y aprueba las decisiones de arquitectura |

---

**Documentos relacionados:** [memoria técnica](memoria_tecnica.md) ·
[matriz de trazabilidad](matriz_trazabilidad.md) · [plan de pruebas](plan_pruebas.md) ·
[arquitectura de microservicios](arquitectura_microservicios.md) · [README](../README.md)
