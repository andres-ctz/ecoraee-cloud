# 3. Arquitectura objetivo (TO-BE): negocio, información, aplicaciones y tecnología

**Requisitos:** RF-AE-02, RF-AE-03 y RF-AE-04.

> **Borrador de trabajo.** El TO-BE describe el sistema **ya implementado** en este repositorio;
> lo que falta se marca como pendiente. La vista tecnológica se detallará con la arquitectura
> cloud que el equipo ya tiene (en `infrastructure/`).

## 3.1 Arquitectura de negocio

### Proceso TO-BE de punta a punta (BPMN)

Rectángulos: tareas. Rombos: compuertas exclusivas. Círculos: eventos de inicio y fin. Las
etiquetas `[RN-xx]` marcan la regla que valida la base en ese paso.

```mermaid
flowchart LR
  subgraph GEN[Generador]
    g0((Equipos en desuso)) --> g1[Registrar lote y equipos<br/>código único RN-01]
    g1 --> g2{¿Puede llevarlo?}
    g2 -- no --> g3[Solicitar RECOLECCIÓN]
    g2 -- sí --> g4[Registrar ENTREGA]
  end
  subgraph ACO[Operador de acopio]
    a0[Programar fecha RN-09] --> a1[Recibir lote<br/>todos pasan a RECOLECTADO]
  end
  subgraph TEC[Técnico evaluador]
    t1[Evaluar equipo RN-02] --> t2{Clasificación}
  end
  subgraph TRA[Tratamiento]
    r1[Reacondicionar] --> r2[Asignar a beneficiaria RN-04]
    s1[Reciclar] --> s2[Valorizar]
    x1[Disposición controlada]
  end
  subgraph COO[Coordinación logística]
    c1[Transferir entre centros<br/>RN-03 RN-05 RN-06] --> c2[Subir evidencia de cierre RN-07]
    c2 --> c3[Cerrar trazabilidad RN-08]
    c3 --> c4((Destino confirmado))
    c5[Analizar red: flujo máximo y corte mínimo]
  end
  g3 --> a0
  g4 --> a0
  a1 --> t1
  t2 -- reutilizable / reparable --> r1
  t2 -- reciclable --> s1
  t2 -- no recuperable --> x1
  r1 -. si cambia de centro .-> c1
  r2 --> c2
  s2 --> c2
  x1 --> c2
```

**Diferencias clave con el AS-IS:**

- un solo proceso con un dueño por tarea;
- cada paso deja registro (historial y auditoría);
- las compuertas las decide una regla, no una costumbre;
- el proceso **termina** en un evento verificable: destino confirmado con evidencia.

### Roles y separación de funciones

| Rol | Puede | No puede |
|---|---|---|
| Generador | registrar lotes, solicitar, ver sus equipos | evaluar, mover, cerrar |
| Operador de acopio | recibir, programar solicitudes, subir evidencia de recepción | evaluar, cerrar |
| Técnico evaluador | evaluar y clasificar (RN-02), subir evidencia de evaluación | recibir, transferir |
| Coordinador logístico | transferir, cambiar estado de tratamiento, cerrar, analizar la red | evaluar |
| Reacondicionador | cambiar estado de tratamiento | evaluar, cerrar |
| Administrador | todas las operaciones de gestión, con auditoría | registrar evaluaciones: RN-02 las reserva al técnico |
| Comité de arquitectura | consultar todo (solo lectura) | modificar datos |

## 3.2 Arquitectura de información

| Dominio de datos | Entidades | Propietario (*data owner*) | Calidad | Seguridad | Retención propuesta |
|---|---|---|---|---|---|
| Actores | organización, usuario, rol | administrador | correo único, rol obligatorio | hash bcrypt; mínimo privilegio | mientras la cuenta esté activa, más 1 año |
| Red física | centro, tipo de centro | coordinación | capacidad ≥ 0, nombre único | lectura para usuarios autenticados | permanente |
| Equipos | lote, dispositivo, categoría, marca | generador (alta), operador (custodia) | peso > 0, serie única por marca, código UUID | el generador solo ve lo suyo | 5 años tras el cierre |
| Ciclo de vida | solicitud, recepción, evaluación, historial, transferencia, cierre | coordinación | transiciones válidas (δ), reglas RN | escritura solo mediante funciones o la API | 5 años (evidencia normativa) |
| Evidencias | evidencia (metadatos) + objeto en S3 | quien la sube, según el propósito | tipo, propósito y dueño obligatorios | bucket privado; URL temporal; acceso por rol (RN-07) | 5 años; ciclo de vida a almacenamiento frío en S3 |
| Modelo de red | escenario, arista, resultado de flujo | coordinación y comité | capacidad ≥ 0, sin lazos, flujo ≤ capacidad | lectura por coordinación, administración y comité | permanente (histórico de decisiones) |
| Auditoría | auditoría | comité de arquitectura | escrita solo por triggers | sin borrado desde la API | 5 años |

**Flujo de información:**

```mermaid
flowchart LR
  F[Frontend React] -- JSON/HTTPS + JWT --> A[API FastAPI]
  A -- SQL con parámetros --> B[(PostgreSQL / RDS)]
  A -- PUT/GET firmados --> S[(S3 evidencias)]
  B -- aristas del escenario --> M[Módulo de flujo máximo]
  M -- resultado y corte --> B
  B -- agregados --> P[/publico/resumen/]
  P --> L[Página pública]
```

El detalle del modelo está en `docs/base_datos/modelo_datos.md` y
`docs/base_datos/diccionario_datos.md`.

## 3.3 Arquitectura de aplicaciones

| Módulo (router) | Responsabilidad | Interfaces principales | Depende de |
|---|---|---|---|
| `auth` | autenticación y sesión | `POST /auth/login`, `GET /auth/me` | usuario, JWT |
| `catalogos` | datos de referencia | `GET /catalogos/{estados,centros,…}` | catálogos |
| `dispositivos` | lotes, equipos, recepción, evaluación, estados, cierre, trazabilidad | `/lotes`, `/dispositivos/*` | `fn_cambiar_estado`, `sp_cerrar_trazabilidad`, triggers |
| `solicitudes` | recolección y entrega | `/solicitudes`, `/programar`, `/cancelar` | trigger RN-09 |
| `transferencias` | movimientos entre centros | `/transferencias`, `/ejecutar` | `sp_crear_transferencia`, `sp_ejecutar_transferencia` |
| `evidencias` | carga y acceso a archivos | `/evidencias`, `/acceso`, `/archivo` | `storage.py` (local o S3) |
| `red` | flujo máximo y corte mínimo | `/red/escenarios`, `/flujo` | `math/flujo_maximo.py` |
| `indicadores` | tablero interno | `/indicadores/resumen`, `/detalle` | vistas |
| `publico` | transparencia sin login | `/publico/resumen` | solo agregados |

```mermaid
flowchart TB
  subgraph Cliente
    LP[Página pública] --- SIS[Sistema por rol]
  end
  subgraph API[API FastAPI]
    AUTH[auth] & DISP[dispositivos] & SOL[solicitudes] & TRF[transferencias] & EVI[evidencias] & RED[red] & IND[indicadores] & PUB[publico]
  end
  SIS --> AUTH & DISP & SOL & TRF & EVI & RED & IND
  LP --> PUB
  RED --> MATH[math/flujo_maximo.py]
  EVI --> STO[storage.py → S3]
  DISP & SOL & TRF & EVI & RED & IND & PUB --> DB[(PostgreSQL: reglas, vistas, auditoría)]
```

**Decisiones de aplicación:**

- **SQL explícito** con psycopg, sin ORM, para controlar las consultas y los planes (RF-BD).
- Reglas en la base (P2): la API es delgada y traduce los errores a HTTP.
- El módulo matemático es independiente y probado aparte. Se puede reutilizar sin la API, como
  hace `comparar_escenarios.py`.

## 3.4 Arquitectura tecnológica (objetivo)

> Pendiente de integrar con la arquitectura cloud del equipo. A continuación va la referencia
> del PDF (sección 7.2) con las decisiones ya tomadas en el código.

| Capa | Servicio AWS | Decisión ya tomada en el código |
|---|---|---|
| Frontend | S3 (sitio estático), opcionalmente con CloudFront | `npm run build` genera estáticos; `VITE_API_URL` configurable |
| API | EC2, con evolución a ECS (contenedores) | la configuración se lee del entorno (`config.py`); sin estado local |
| Datos | RDS PostgreSQL en subred privada | los scripts `database/init/` recrean el esquema (RNF-09) |
| Evidencias | S3 privado | `storage.py` ya soporta S3 con el rol IAM de la instancia (sin llaves) |
| Red | VPC con subredes públicas y privadas y grupos de seguridad | la base solo acepta tráfico desde la API |
| Identidad | IAM con roles de mínimo privilegio | la API usa el rol de la instancia para S3 |
| Monitoreo | CloudWatch: logs, métricas y alarmas | `/health` para chequeos |
| Automatización | CloudFormation | plantillas en `infrastructure/` (pendiente) |
