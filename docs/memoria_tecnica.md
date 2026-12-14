# Memoria técnica · EcoRAEE Cloud

Proyecto Integrador · Quinto semestre · Ingeniería en Sistemas de Información (UIDE)

> **Estado: borrador de trabajo (2026-12-09).** Sigue la estructura del documento del Proyecto
> Integrador y resume los documentos de detalle, a los que enlaza. Las secciones marcadas con
> **[equipo]** necesitan datos que solo el equipo tiene. Las marcadas con **[AWS]** se completan
> con el despliegue. Los textos académicos (Innovación y Arquitectura Empresarial) son borradores
> que el equipo debe revisar y hacer suyos.

## Índice

1. [Introducción](#1-introducción)
2. [Objetivos](#2-objetivos)
3. [Alcance, restricciones y exclusiones](#3-alcance-restricciones-y-exclusiones)
4. [Articulación curricular](#4-articulación-curricular)
5. [Requerimientos](#5-requerimientos)
6. [Actores y casos de uso](#6-actores-y-casos-de-uso)
7. [Diseño de arquitectura](#7-diseño-de-arquitectura)
8. [Desarrollo](#8-desarrollo)
9. [Fases, hitos y entregables](#9-fases-hitos-y-entregables)
10. [Validación y resultados](#10-validación-y-resultados)
11. [Conclusiones](#11-conclusiones)
12. [Referencias](#12-referencias)

---

## 1. Introducción

### 1.1 Contexto

Los equipos eléctricos y electrónicos en desuso (RAEE) suelen gestionarse con hojas de cálculo,
registros dispersos y mensajes informales. Así no se sabe con certeza de dónde viene cada equipo,
en qué estado está, quién lo tiene ni cuál fue su destino. EcoRAEE Cloud es un MVP que gestiona
ese ciclo para una red de economía circular: generadores, centros de acopio, técnicos,
reacondicionadores, recicladores y beneficiarios.

### 1.2 Problema integrador

No existe un mecanismo único para saber qué equipos se registraron, quién los recibió, cómo se
evaluaron, qué ruta siguieron y cuánta capacidad tiene la red para moverlos hacia
reacondicionamiento, reciclaje o disposición. Eso produce duplicados, pérdida de trazabilidad y
decisiones con información incompleta. El AS-IS está en
[`arquitectura_empresarial/02_as_is.md`](arquitectura_empresarial/02_as_is.md).

### 1.3 Escenario

Una red universitaria con dos centros de acopio (Campus Norte y Campus Sur), un taller de
reacondicionamiento, una planta de reciclaje, un sitio de disposición controlada y dos
beneficiarias (una fundación y una escuela rural). Todos los datos son sintéticos:
organizaciones "(demo)" y usuarios `@demo.local`.

## 2. Objetivos

**General:** diseñar, implementar y validar una plataforma cloud para la trazabilidad y la
optimización del flujo de RAEE, integrando las cinco asignaturas en un MVP documentado, seguro y
reproducible.

| Código | Objetivo específico | Dónde se cumple |
|---|---|---|
| OE-MD | Formalizar reglas y modelar la red como grafo con flujo máximo y corte mínimo | [`matematicas/formalizacion_y_red.md`](matematicas/formalizacion_y_red.md), `math/` |
| OE-CL | Desplegar en AWS con seguridad, costos controlados e IaC | `infrastructure/` **[AWS]** |
| OE-BD | Base de datos normalizada, transaccional, íntegra y optimizada | `database/`, [`base_datos/`](base_datos/) |
| OE-IN | Evaluar el valor social, ético y ambiental | [`../innovation/`](../innovation/) |
| OE-AE | Arquitecturas de negocio, información, aplicaciones y tecnología con TOGAF | [`arquitectura_empresarial/`](arquitectura_empresarial/) |
| OE-INT | MVP integrado y trazable de objetivos a evidencias | [`matriz_trazabilidad.md`](matriz_trazabilidad.md) |

## 3. Alcance, restricciones y exclusiones

**Incluido y construido:** login con ocho roles; registro de equipos y lotes; solicitudes de
recolección o entrega; recepción, evaluación técnica, tratamiento, transferencias entre centros,
evidencias en almacenamiento de objetos (local o S3), cierre de trazabilidad; análisis de red con
flujo máximo y corte mínimo; indicadores; página pública con agregados.

**Excluido (sección 3.2 del documento):** operación real de transporte y tratamiento, IoT/GPS,
pagos, datos personales reales, despliegue multirregión, ruteo geográfico de vehículos y
certificación legal de gestores.

**Restricciones respetadas:** datos sintéticos; decisiones justificadas desde el negocio (ADR en
[`arquitectura_empresarial/04_brechas_roadmap_gobierno.md`](arquitectura_empresarial/04_brechas_roadmap_gobierno.md));
repositorio Git organizado; diagramas en Mermaid editable. Presupuestos y alertas de AWS:
**[AWS]**.

## 4. Articulación curricular

La secuencia del documento se cumplió así:

1. **Arquitectura Empresarial → entidades y reglas.** Las capacidades y el proceso TO-BE definen
   las entidades (dispositivo, lote, solicitud, evaluación, transferencia, evidencia, cierre) y las
   reglas RN-01 a RN-09.
2. **Matemática Discreta → reglas formales.** Cada regla se expresa como proposición (por ejemplo
   RN-05: m ↔ (w ∧ s)) y se implementa como trigger o procedimiento que la hace cumplir.
3. **Bases de Datos → datos para la red.** La tabla `arista_red` y los escenarios alimentan el
   algoritmo; los resultados se guardan y se consultan con `v_ultimo_flujo_escenario` y
   `v_cuellos_botella`.
4. **Nube → despliegue.** Frontend, API, base, evidencias y observabilidad **[AWS]**.
5. **Innovación → cambios de diseño.** El análisis ético modificó el sistema (sección 10.4).

## 5. Requerimientos

Los 46 requisitos (30 funcionales de las cinco asignaturas, 6 de integración y 10 no
funcionales) están trazados uno por uno en [`matriz_trazabilidad.md`](matriz_trazabilidad.md).

### 5.1 Reglas de negocio implementadas

| Regla | Contenido | Implementación |
|---|---|---|
| RN-01 | Identificador único e historial de estados | `UNIQUE` en serie, `historial_estado`, `fn_cambiar_estado` |
| RN-02 | Solo un técnico autorizado evalúa o reclasifica | trigger `evaluacion_solo_tecnico` |
| RN-03 | Un movimiento no cierra con origen, destino, responsable o evidencia incompletos | `sp_ejecutar_transferencia` |
| RN-04 | Un equipo no recuperable no se asigna a un beneficiario | trigger `dispositivo_reglas` |
| RN-05 | Lo transferido por una arista no supera su capacidad disponible | `sp_ejecutar_transferencia`, `flujo_dentro_de_capacidad` |
| RN-06 | El inventario actualiza origen y destino de forma atómica | transacción única en `sp_ejecutar_transferencia` |
| RN-07 | Evidencias accesibles solo por rol y propósito | `routers/evidencias.py` |
| RN-08 | El cierre exige destino final y fecha de confirmación | `sp_cerrar_trazabilidad` |
| RN-09 | Una solicitud por lote activo, hacia un acopio activo | `trg_solicitud_al_crear` (`09_solicitudes.sql`) |

Los mensajes de error llevan el código de la regla (`RN-0X: …`) y la API los devuelve como 409.

### 5.2 Criterios globales de aceptación

| Criterio | Estado | Evidencia |
|---|:-:|---|
| 6. Ciclo de trazabilidad de extremo a extremo | ✅ | CP-14 |
| 7. Datos del modelo matemático desde la base, resultados guardados | ✅ local · 🟡 RDS | CP-09 |
| 8. Solución desplegada según la arquitectura objetivo | ⏳ | **[AWS]** |
| 9. Integridad transaccional, acceso y reproducibilidad | ✅ | CP-01, CP-04, CP-05; base desde `database/init/` |
| 10. El análisis ético modifica el diseño | ✅ | sección 10.4 |
| 11. La memoria relaciona objetivos, requisitos, componentes, pruebas y evidencias | ✅ | este documento y la matriz |

## 6. Actores y casos de uso

| Rol en el sistema | Actor del documento | Puede |
|---|---|---|
| Generador | Generador | registrar equipos y lotes, pedir recolección o entrega, ver solo lo suyo |
| Operador | Operador de centro | programar solicitudes, recibir lotes, transferir entre centros |
| Reacondicionador | Organización de reacondicionamiento | consultar equipos y avanzarlos por la ruta de tratamiento |
| Entidad beneficiaria | Entidad beneficiaria | rol creado; su vista propia (necesidades y confirmación de recepción) es la brecha B15, propuesta |
| Técnico | Técnico evaluador | registrar la evaluación y la clasificación (único rol que puede, RN-02) |
| Coordinador | Coordinación logística | gestionar transferencias, cierres y análisis de red |
| Comité | Comité / auditoría | consultar en solo lectura |
| Administrador | Administración | gestión general (no evalúa) |

Los casos de uso y el BPMN TO-BE de punta a punta están en
[`arquitectura_empresarial/03_to_be.md`](arquitectura_empresarial/03_to_be.md). El backend valida
siempre los permisos con `require_roles`; el frontend solo ordena las pestañas según el rol.

## 7. Diseño de arquitectura

### 7.1 Arquitectura empresarial

TOGAF ADM (fases preliminar a H) con mapa de capacidades, AS-IS, TO-BE, análisis de brechas,
hoja de ruta, Architecture Review Board y registro de decisiones:
[`arquitectura_empresarial/`](arquitectura_empresarial/).

### 7.2 Arquitectura lógica y cloud

```mermaid
flowchart LR
  U[Usuarios por rol] --> F[Frontend React<br/>landing pública + sistema]
  P[Público] --> F
  F -->|HTTPS + JWT| A[API FastAPI]
  A -->|psycopg 3, SQL explícito| D[(PostgreSQL 16<br/>reglas en triggers)]
  A -->|rol IAM| S[(Evidencias<br/>local o S3)]
  A --> M[Módulo matemático<br/>Edmonds-Karp]
  M -->|aristas y capacidades| D
```

Despliegue en AWS según la arquitectura corregida del equipo (us-east-1, VPC `10.20.0.0/16` en
dos zonas de disponibilidad):

- **Entrada:** CloudFront con HTTPS y un solo dominio; `/` sirve el frontend desde el bucket S3
  privado `ecoraee-frontend` (acceso solo por OAC) y `/api/*` va al Application Load Balancer.
- **Cómputo:** ALB en las subredes públicas A y B; EC2 t3.micro con la API en las subredes
  privadas, en un Auto Scaling Group que abarca las dos zonas (mínimo 2, máximo 4).
- **Datos:** RDS PostgreSQL en subred privada con réplica en espera Multi-AZ y failover
  automático; evidencias en el bucket privado `ecoraee-evidencias` con URLs prefirmadas, por VPC
  endpoint de S3.
- **Seguridad:** cadena de security groups internet → SG-ALB (80/443) → SG-App (8000, solo desde
  SG-ALB) → SG-RDS (5432, solo desde SG-App); rol IAM en las instancias, sin access keys; equipo
  técnico en la consola con MFA.
- **Operación y costos:** CloudWatch para logs, métricas y alarmas; SNS opcional para avisos; un
  solo NAT Gateway; RDS Multi-AZ solo durante la demostración; apagar ALB, NAT y RDS al terminar
  las pruebas.

Plantillas de CloudFormation, despliegue, costos y evidencias: **[AWS]**.

### 7.3 Arquitectura de datos

25 tablas en 3FN/BCNF (excepciones justificadas), 5 vistas, 10 índices secundarios, funciones y
triggers para las reglas, y auditoría. Modelos EER, relacional y físico en
[`base_datos/modelo_datos.md`](base_datos/modelo_datos.md); diccionario en
[`base_datos/diccionario_datos.md`](base_datos/diccionario_datos.md); normalización e índices en
[`base_datos/informe_normalizacion_indices.md`](base_datos/informe_normalizacion_indices.md).

### 7.4 Modelo matemático

La red es un grafo dirigido G = (V, E) con capacidad c(e) en kg/mes por arista, una fuente que
alimenta los acopios y un sumidero que recoge los destinos. Edmonds-Karp calcula el flujo máximo
y el corte mínimo. Formalización completa, tablas de verdad, conjuntos y relaciones en
[`matematicas/formalizacion_y_red.md`](matematicas/formalizacion_y_red.md).

### 7.5 Ciclo de trazabilidad

Diagrama del Apéndice A.4. Es la relación T de transiciones permitidas, tal como está cargada en
`transicion_estado` (`database/init/02_catalogos.sql`):

```mermaid
stateDiagram-v2
  [*] --> REGISTRADO: registro (generador)
  REGISTRADO --> RECOLECTADO: recepción en acopio (operador)
  RECOLECTADO --> EVALUADO: evaluación técnica (RN-02)
  EVALUADO --> REACONDICIONAMIENTO: reutilizable / reparable
  EVALUADO --> RECICLAJE: reciclable
  EVALUADO --> DISPOSICION: no recuperable
  REACONDICIONAMIENTO --> ASIGNADO: entrega a beneficiario (RN-04)
  RECICLAJE --> VALORIZADO: material recuperado
  ASIGNADO --> CERRADO: cierre (RN-08)
  VALORIZADO --> CERRADO: cierre (RN-08)
  DISPOSICION --> CERRADO: cierre (RN-08)
  CERRADO --> [*]
```

Solo `fn_cambiar_estado` cambia el estado: rechaza cualquier par que no esté en T (CP-03) y cada
cambio queda en `historial_estado` con fecha, actor y observación.

### 7.6 Seguridad, privacidad y gobierno

Contraseñas con bcrypt; JWT con expiración; autorización por rol en cada endpoint; evidencias con
validación de tipo real y tamaño, y acceso por propósito (RN-07); página pública solo con
agregados; secretos fuera del repositorio (`.env`); en AWS, S3 con el rol de la instancia sin
claves en el código. Matriz de riesgos y controles en
[`../innovation/03_etica_y_riesgos.md`](../innovation/03_etica_y_riesgos.md).

## 8. Desarrollo

### 8.1 Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, Vite 8, GSAP 3 (landing y sistema con el mismo sistema visual) |
| API | FastAPI, Pydantic, PyJWT, bcrypt, boto3 |
| Datos | PostgreSQL 16 (Docker en desarrollo; RDS en AWS), psycopg 3 con SQL explícito |
| Matemática | Python estándar (`math/flujo_maximo.py`) |
| Pruebas | pytest, httpx, moto (S3 simulado), scripts SQL en transacción revertida |
| Nube | AWS: S3, EC2/ECS, RDS, VPC, IAM, CloudWatch, CloudFormation **[AWS]** |

### 8.2 Estructura del repositorio

`backend/` (API y pruebas), `frontend/` (landing y sistema), `database/` (init, tests,
optimización, respaldo), `math/` (algoritmo, escenarios, resultados), `docs/` (esta memoria y los
documentos por asignatura), `innovation/`, `infrastructure/` **[AWS]**, `evidence/` (índice en
[`../evidence/README.md`](../evidence/README.md)). Cómo levantar todo: `README.md`.

### 8.3 Organización del equipo **[equipo]**

| Integrante | Rol en el proyecto | Asignatura que lidera |
|---|---|---|
| … | … | … |

## 9. Fases, hitos y entregables

| Bloque | Entregables | Estado |
|---|---|:-:|
| Matemática Discreta | formalización, grafo, algoritmo con pruebas, comparación de escenarios | ✅ |
| Bases de Datos | modelos, scripts, vistas, índices, CP-06, ACID, concurrencia, respaldo | ✅ |
| Innovación | actores, top-down/bottom-up, ética y riesgos, intervención, escenario futuro, pitch en inglés | 🟡 borrador |
| Arquitectura Empresarial | contexto, AS-IS, TO-BE, BPMN, brechas, roadmap, ARB | 🟡 borrador |
| Nube | plantillas, despliegue, IAM, monitorización, costos, CI/CD | ⏳ |
| Integración | MVP local, matriz, plan de pruebas, evidencias, esta memoria | ✅ · despliegue ⏳ |
| Video y presentación | demo y defensa | **[equipo]** |

## 10. Validación y resultados

Detalle de cada caso en [`plan_pruebas.md`](plan_pruebas.md); archivos en
[`../evidence/README.md`](../evidence/README.md).

### 10.1 Resultado de las pruebas

- **40/40** pruebas de la API (acceso por rol, registro, transiciones, transferencias, evidencias,
  cierre, solicitudes, indicadores, página pública).
- **6/6** pruebas del algoritmo de flujo máximo.
- **Todas** las comprobaciones SQL: reglas RN-02..RN-09, vistas e índices, ACID, concurrencia
  (bloqueo de fila, `lock_timeout`, interbloqueo) y respaldo con recuperación.
- CP-01..CP-14 aprobados (CP-09..CP-13 en AWS el 2026-12-14); CP-15 parcial.
- En AWS: 39 pruebas de la API aprobadas contra la nube y 2 omitidas con motivo (`evidence/nube/`).

### 10.2 Métricas mínimas

| Métrica (sección 10.2) | Valor observado | Fuente |
|---|---|---|
| Equipos con trazabilidad cerrada | 10 de 152 (6,6 %) en la base demo* | `/indicadores/resumen` |
| Peso por estado | p. ej. 588,1 kg recolectados; 46,5 kg cerrados | `/indicadores/resumen` |
| Flujo máximo por escenario | base 105 · ampliado 150 (+42,9 %) · falla del taller 45 (−57,1 %) kg/mes | `math/resultados/comparacion_escenarios.md` |
| Aristas saturadas | 5 de 8 · 6 de 8 · 2 de 4 | ídem |
| Tiempo de respuesta (p95, 10 clientes) | 17,7–39,8 ms en consultas; 234 ms en login (bcrypt); 0 % errores | `evidence/integracion/RNF-01_rendimiento_api.md` |
| Consulta sin índice → con índice | historial de un equipo 15,0 → 0,006 ms (Seq Scan → Index Scan) | `evidence/base_datos/CP-06_comparacion_planes.txt` |
| Disponibilidad observada | 0 errores en 720 peticiones de la prueba de carga | RNF-01 |
| Costo mensual estimado | **[AWS]** | — |
| Riesgos éticos | identificados, mitigados y pendientes en la matriz | `innovation/03_etica_y_riesgos.md` |

\* La base demo incluye los equipos que crean las pruebas automáticas, que quedan abiertos; por
eso el porcentaje de cierre es bajo. Sobre los datos demo originales hay 9 equipos cerrados
(`evidence/base_datos/01_verificacion.txt`).

### 10.3 Interpretación y decisiones

- **Red.** En el escenario base el cuello de botella está en la salida del taller hacia las
  beneficiarias y en la disposición controlada: son aristas del corte mínimo, así que ampliar los
  acopios no aumenta el flujo. El escenario ampliado sube a 150 kg/mes y mueve el corte hacia la
  entrada del taller. Si el taller falla, la red cae a 45 kg/mes (−57,1 %): el taller es un punto
  único de falla del negocio. **Decisión:** priorizar un segundo reacondicionador o un acuerdo de
  respaldo antes que más acopios (hoja de ruta en AE).
- **Base de datos.** Los índices cambian los planes a Index Scan y bajan el costo hasta en dos
  órdenes de magnitud en las consultas de historial y auditoría, las más usadas por la
  trazabilidad. **Decisión:** mantener los 10 índices; el costo de escritura es bajo frente a la
  frecuencia de lectura.
- **Rendimiento.** Todas las operaciones cumplen p95 < 500 ms con margen. El login es lo más
  lento (≈ 200 ms) por bcrypt, lo cual es intencional. **Decisión:** no optimizar el hash; repetir
  la medición en AWS.
- **Concurrencia.** El bloqueo de fila evita actualizaciones perdidas y PostgreSQL resuelve los
  interbloqueos abortando una sesión. **Hallazgo:** la API convertía las violaciones de reglas y
  de unicidad en 409 (y las de claves foráneas y CHECK en 422), pero el interbloqueo (40P01) y el
  bloqueo no disponible (55P03) llegaban como 500, y sin `lock_timeout` una petición podía quedar
  esperando sin límite. **Decisión aplicada:** `lock_timeout` de 3 s en las conexiones y un
  manejador en `main.py` que responde 409 con un mensaje para reintentar (prueba
  `test_concurrencia.py`).

### 10.4 Cambios de diseño derivados del análisis social y ético (criterio 10)

| Hallazgo | Cambio | Estado |
|---|---|:-:|
| Generadores sin transporte | Solicitudes de RECOLECCIÓN **o** ENTREGA con observaciones | implementado |
| Exposición de datos en lo público | `/publico/resumen` solo con agregados | implementado |
| Evidencias con datos sensibles | Acceso por propósito y rol (RN-07) | implementado |
| Datos personales en equipos donados | RN-10: no asignar a un beneficiario sin certificado de borrado | propuesto |
| Poder de las beneficiarias | Confirmación de recepción como parte del cierre | propuesto |

### 10.5 Limitaciones

- En la nube, la red base (VPC, subredes, security groups) se creó a mano y las plantillas la reutilizan;
  falta un presupuesto en AWS Budgets y el inicio de sesión concurrente supera el objetivo (p95 4 s con 10).
- Las mediciones de rendimiento se hicieron en local y desde un solo equipo contra AWS (la red pesa ~300 ms).
- CP-15 se hizo con perfiles simulados; falta una sesión con usuarios reales.
- La red tiene capacidades sintéticas; los resultados muestran el método, no una red real.
- Innovación y AE se construyeron desde el sistema; falta integrar el diagnóstico de campo del
  equipo.

## 11. Conclusiones

> Borrador: el documento pide redactarlas al terminar todas las pruebas. Se completan tras el
> despliegue en AWS.

1. **Objetivo general.** El MVP cubre el ciclo completo de trazabilidad, desde el registro hasta el
   cierre con destino verificable (CP-14), con reglas de negocio que la base hace cumplir y no solo
   la interfaz (CP-03, CP-05). Falta la parte cloud para cumplirlo entero.
2. **Matemática.** El modelo de flujo convierte una pregunta de negocio ("¿cuánto podemos mover y
   dónde se atasca?") en una respuesta verificable: 105 kg/mes en el escenario base, con el taller
   como cuello de botella y punto único de falla.
3. **Bases de datos.** Poner las reglas en triggers y procedimientos dio integridad aun ante fallos y
   concurrencia (ACID, 40P01, 55P03), y los índices mejoraron las consultas de trazabilidad.
4. **Innovación.** El análisis ético cambió el diseño: la modalidad ENTREGA, los agregados públicos y
   el acceso a evidencias por propósito vienen de ese análisis.
5. **Arquitectura empresarial.** La principal brecha restante es tecnológica (despliegue y
   operación en la nube) y organizacional (acuerdos con un segundo reacondicionador).
6. **Trabajo futuro priorizado:** despliegue en AWS con IaC; RN-10 de borrado seguro; confirmación
   de recepción por beneficiarias; prueba con usuarios reales; datos de capacidad reales de la red.

## 12. Referencias

- Documento del Proyecto Integrador, Quinto Semestre, UIDE (2026).
- Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C. (2022). *Introduction to Algorithms* (4th ed.). MIT Press.
- Elmasri, R., & Navathe, S. B. (2016). *Fundamentals of Database Systems* (7th ed.). Pearson.
- Johnsonbaugh, R. (2018). *Matemáticas discretas*. Pearson Educación.
- Lankhorst, M. (Ed.). (2017). *Enterprise Architecture at Work* (4th ed.). Springer.
- The Open Group. (2022). *The TOGAF Standard, 10th Edition*.
- PostgreSQL Global Development Group. (2024). *PostgreSQL 16 Documentation*.
- Amazon Web Services. *AWS Well-Architected Framework*.
