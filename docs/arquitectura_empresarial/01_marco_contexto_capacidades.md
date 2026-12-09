# 1. Marco, contexto, propuesta de valor, principios y capacidades

**Asignatura:** Arquitectura Empresarial e Industrial. Requisitos RF-AE-01 y RF-AE-05.

> **Borrador de trabajo.** Integrar con el contexto y el AS-IS entregados en los parciales
> anteriores.

## 1.1 Marco de referencia: TOGAF ADM

**Elección:** TOGAF 10, ciclo ADM (Architecture Development Method). Zachman se usa como lista de
control de completitud.

| Criterio | TOGAF ADM | Zachman |
|---|---|---|
| Naturaleza | **método**: dice qué hacer y en qué orden | **taxonomía**: clasifica artefactos, sin proceso |
| Transición AS-IS → TO-BE | fases B a D y análisis de brechas explícito | no la cubre |
| Hoja de ruta y gobierno | fases E a H y Architecture Board | no los cubre |
| Encaje con el proyecto | el PDF pide AS-IS, TO-BE, brechas, roadmap y ARB, que son justo las salidas de TOGAF | útil para verificar que no falte ninguna perspectiva |

**Cómo se recorrió el ADM:**

| Fase ADM | Producto en EcoRAEE | Dónde |
|---|---|---|
| Preliminar | principios, marco, comité de arquitectura | este documento, §1.4 y 04 §4.5 |
| A. Visión | contexto, actores, propuesta de valor, objetivos | este documento |
| B. Negocio | capacidades, procesos AS-IS y TO-BE (BPMN) | 01 §1.5, 02, 03 §3.1 |
| C. Sistemas de información | datos (dominios, propietarios) y aplicaciones (módulos, interfaces) | 03 §3.2–3.3, `docs/base_datos/` |
| D. Tecnología | arquitectura AWS objetivo | 03 §3.4 y `infrastructure/` (pendiente) |
| E. Oportunidades y soluciones | análisis de brechas y paquetes de trabajo | 04 §4.1 |
| F. Plan de migración | hoja de ruta | 04 §4.3 |
| G. Gobierno de la implementación | ARB, decisiones registradas, métricas | 04 §4.5–4.7 |
| H. Gestión del cambio | solicitudes de cambio (por ejemplo RN-09 y RN-10) | 04 §4.6 |

## 1.2 Contexto y motivadores

**Organización (ficticia):** una red de economía circular liderada por la universidad, con
operadores de acopio, un taller de reacondicionamiento, una planta de reciclaje, un sitio de
disposición controlada y dos entidades beneficiarias.

| Motivador | Descripción |
|---|---|
| Normativo | demostrar el destino final de cada residuo electrónico |
| Ambiental | aumentar la reutilización y reducir la disposición |
| Social | que los equipos útiles lleguen a quien los necesita, sin riesgos para la privacidad |
| Operativo | hoy no se sabe cuánta capacidad tiene la red ni dónde se atasca |
| Académico | integrar cinco asignaturas en un producto común |

**Objetivos de negocio (trazados a los requisitos en `docs/matriz_trazabilidad.md`):**

- **OB1:** trazabilidad del 100 % de los equipos, desde el registro hasta el cierre.
- **OB2:** conocer y ampliar la capacidad de la red con datos (flujo máximo y corte mínimo).
- **OB3:** evidencias centralizadas con acceso controlado.
- **OB4:** reglas de negocio aplicadas de forma uniforme, sin depender de cada persona.
- **OB5:** plataforma reproducible, segura y con costo controlado.

## 1.3 Propuesta de valor

| Segmento | Dolor actual | Valor que entrega EcoRAEE |
|---|---|---|
| Generador (universidad) | no puede demostrar qué pasó con sus equipos | solicitud en línea, estado de cada equipo y cierre con evidencia |
| Operador de acopio | registros en papel, lotes sin identificar | código único por lote y por equipo, recepción en un paso |
| Técnico evaluador | criterios dispersos | clasificación guiada que define el tratamiento |
| Coordinación logística | no sabe cuánto cabe en cada ruta | transferencias con control de capacidad y análisis de cuellos de botella |
| Beneficiaria | recibe equipos sin garantías | equipos clasificados como asignables, con trazabilidad (y borrado certificado, RN-10 propuesta) |
| Comité de arquitectura y dirección | sin indicadores | panel de inventario, recuperación, capacidad usada y cuellos de botella |

## 1.4 Principios de arquitectura

| # | Principio | Justificación | Implicación (cómo se cumple) |
|---|---|---|---|
| P1 | **Un solo registro de la verdad** | los registros independientes provocan la trazabilidad parcial del AS-IS | una base transaccional común (PostgreSQL / RDS); ningún módulo guarda su propia copia |
| P2 | **Las reglas viven donde viven los datos** | una regla en la interfaz se puede saltar | RN-01 a RN-09 en triggers y procedimientos; la API traduce sus errores a 409 |
| P3 | **Mínimo privilegio y separación de funciones** | evidencias y decisiones sensibles | 8 roles; `require_roles` en cada endpoint; IAM con mínimo privilegio en AWS |
| P4 | **Todo cambio deja rastro** | auditoría y confianza | `historial_estado` y `auditoria` mediante triggers, con el autor de cada cambio |
| P5 | **Decidir con datos** | la intuición apuntaba a ampliar el acopio, y el modelo mostró que el límite está en el taller | modelo de red alimentado por la base; indicadores verificables |
| P6 | **Privacidad por diseño** | equipos y evidencias pueden contener datos personales | solo agregados en lo público; datos sintéticos; RN-07; propuesta RN-10 |
| P7 | **Reproducible y portable** | evitar dependencia y pérdida de conocimiento | infraestructura como código, scripts SQL versionados, tecnologías abiertas |
| P8 | **Costo consciente** | presupuesto académico | servicios dimensionados al mínimo, etiquetas, presupuesto y alarmas (RNF-08) |

## 1.5 Mapa de capacidades

Nivel de madurez de 0 a 3 (0 = no existe, 1 = manual o aislado, 2 = digital parcial, 3 = digital,
integrado y medido).

| Dominio (nivel 1) | Capacidad (nivel 2) | AS-IS | TO-BE | Soporte en el sistema |
|---|---|:-:|:-:|---|
| **Gestión de generadores** | Registro de equipos y lotes | 1 | 3 | `POST /lotes` |
| | Solicitud de recolección o entrega | 1 | 3 | `POST /solicitudes` (RN-09) |
| **Operación de acopio** | Recepción de lotes | 1 | 3 | `POST /lotes/{id}/recepcion` |
| | Inventario por centro | 1 | 3 | `v_inventario_centro`, `/indicadores/detalle` |
| **Evaluación técnica** | Clasificación | 1 | 3 | `POST /dispositivos/{id}/evaluacion` (RN-02) |
| **Tratamiento** | Reacondicionamiento, reciclaje y disposición | 1 | 3 | `fn_cambiar_estado` (relación δ) |
| **Logística** | Transferencias entre centros | 1 | 3 | `/transferencias` (RN-03, RN-05, RN-06) |
| | Planificación de capacidad | 0 | 3 | `/red/escenarios/{id}/flujo` |
| **Trazabilidad y cierre** | Historial y cierre con evidencia | 0 | 3 | `historial_estado`, cierre (RN-08) |
| | Gestión de evidencias | 1 | 3 | `/evidencias` + S3 (RN-07) |
| **Gobierno** | Auditoría | 0 | 3 | `auditoria` |
| | Indicadores y reportes | 0 | 3 | `/indicadores/*`, `/publico/resumen` |
| | Gestión de identidades y accesos | 1 | 3 | JWT + roles; IAM |
| **Relación con beneficiarias** | Asignación de equipos | 1 | 2 | estado ASIGNADO (RN-04) |
| | Registro de necesidades y retroalimentación | 0 | 2 | **propuesto** (intervención) |

Las capacidades de **planificación de capacidad**, **trazabilidad**, **auditoría** e
**indicadores** pasan de 0 a 3: son las que más valor agregan y las que justifican el proyecto.
