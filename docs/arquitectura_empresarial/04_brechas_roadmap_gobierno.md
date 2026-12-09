# 4. Brechas, dependencias, riesgos, hoja de ruta y gobierno

**Requisitos:** RF-AE-05 y RF-AE-06 (fases E a H de TOGAF).

> **Borrador de trabajo** para revisión del equipo.

## 4.1 Análisis de brechas (AS-IS → TO-BE)

| # | Brecha | AS-IS | TO-BE | Paquete de trabajo | Prioridad | Estado |
|---|---|---|---|---|:-:|---|
| B1 | Identificador por equipo | lote sin detalle | código UUID por equipo y por lote | WP1 base transaccional | Alta | **hecho** |
| B2 | Registro único | planillas por actor | una base PostgreSQL con 25 tablas | WP1 | Alta | **hecho** |
| B3 | Reglas uniformes | criterio personal | RN-01 a RN-09 en la base | WP2 reglas | Alta | **hecho** |
| B4 | Ciclo de vida verificable | sin cierre | estados δ, historial, cierre con evidencia (RN-08) | WP2 | Alta | **hecho** |
| B5 | Control de acceso | archivos compartidos | 8 roles, JWT, permisos por operación | WP3 API | Alta | **hecho** |
| B6 | Evidencias centralizadas | fotos en teléfonos | S3 privado + metadatos + acceso por propósito | WP3 | Alta | **hecho** (S3 pendiente de despliegue) |
| B7 | Solicitudes en línea | correo | solicitud de recolección o entrega | WP3 | Media | **hecho** |
| B8 | Capacidad visible | desconocida | flujo máximo, corte mínimo, escenarios | WP4 modelo de red | Alta | **hecho** |
| B9 | Indicadores | ninguno | panel interno y resumen público | WP5 interfaz | Media | **hecho** |
| B10 | Transferencias atómicas | dos registros separados | procedimiento transaccional (RN-06) | WP2 | Alta | **hecho** |
| B11 | Rendimiento con volumen | — | vistas e índices medidos (CP-06) | WP1 | Media | **hecho** |
| B12 | Plataforma en la nube | equipos personales | VPC, EC2/ECS, RDS, S3, IAM, CloudWatch con CloudFormation | WP6 infraestructura | Alta | **pendiente** |
| B13 | CI/CD | manual | pipeline de pruebas y despliegue | WP6 | Media | **pendiente** |
| B14 | Borrado certificado | no existe | RN-10 y evidencia de BORRADO | WP7 innovación | Alta | **propuesto** |
| B15 | Voz de las beneficiarias | no existe | registro de necesidades y confirmación de uso | WP7 | Media | **propuesto** |

## 4.2 Dependencias entre paquetes

```mermaid
graph LR
  WP1[WP1 Base transaccional] --> WP2[WP2 Reglas en la base]
  WP1 --> WP4[WP4 Modelo de red]
  WP2 --> WP3[WP3 API por rol]
  WP3 --> WP5[WP5 Interfaz]
  WP4 --> WP3
  WP3 --> WP6[WP6 Infraestructura AWS y CI/CD]
  WP5 --> WP6
  WP2 --> WP7[WP7 RN-10 y voz de beneficiarias]
  WP6 --> P[Piloto]
  WP7 --> P
```

La ruta crítica es WP1 → WP2 → WP3 → WP6. Sin la infraestructura, el MVP no queda accesible para
la evaluación (entregable integrado 9.6).

## 4.3 Hoja de ruta

| Etapa | Periodo (PDF) | Entregables | Estado |
|---|---|---|---|
| 0. Fundamentos | Semanas 1–5 (parcial 1) | contexto, AS-IS, requisitos, reglas formales, EER inicial, arquitectura cloud base, diagnóstico social | entregado en el parcial 1 |
| 1. Núcleo | Semanas 6–10 (parcial 2) | TO-BE, BPMN, base relacional, MVP inicial, VPC/IAM, grafo y prototipo del algoritmo, análisis ético | base, reglas, API y algoritmo **hechos**; VPC/IAM según la entrega del equipo |
| 2. Integración | Semanas 11–14 | MVP integrado (solicitudes, transferencias, evidencias, cierre), vistas e índices con CP-06, ACID, documentación | **hecho** en el repositorio |
| 3. Despliegue | Semanas 14–15 | CloudFormation, despliegue en AWS, CloudWatch, costos, CI/CD, evidencias de AWS | **pendiente** |
| 4. Cierre | Semana 16 | memoria técnica, matriz de trazabilidad, video, pitch, defensa | en curso |
| 5. Piloto (fuera del curso) | 6 meses | intervención "Red Circular de Barrio", RN-10, segundo taller | propuesto |

## 4.4 Riesgos de la transición

| Riesgo | P | I | Mitigación |
|---|:-:|:-:|---|
| El despliegue en AWS no está listo para la defensa | 2 | 3 | plantillas reproducibles; entorno local con Docker como respaldo de la demo |
| Costos de AWS por encima del presupuesto académico | 2 | 2 | instancias pequeñas, presupuesto con alarmas, apagar fuera del horario de evaluación |
| Diferencias entre el entorno local y RDS | 1 | 2 | los mismos scripts `database/init/` y las mismas pruebas en los dos entornos |
| Pérdida de datos durante la migración | 1 | 3 | `pg_dump` y simulacro de recuperación probados (`docs/base_datos/pruebas_acid.md`) |
| Adopción baja por los actores | 2 | 2 | interfaz por rol, lenguaje llano, modalidad ENTREGA |

## 4.5 Gobierno: Architecture Review Board (ARB)

En el sistema, el ARB corresponde al rol **COMITE_ARQUITECTURA**: tiene lectura de todo,
auditoría e indicadores, y no modifica datos.

| Aspecto | Definición |
|---|---|
| Integrantes | coordinación del proyecto (preside), responsable de datos, responsable de nube, responsable de innovación social y un representante de los usuarios (operador o beneficiaria) |
| Frecuencia | quincenal durante el desarrollo; trimestral durante la operación, junto con la mesa comunitaria |
| Qué decide | cambios a reglas de negocio (RN), al modelo de datos, a los servicios de nube y a los permisos de los roles; excepciones a los principios |
| Cómo decide | solicitud de cambio, análisis de impacto en capacidades, datos, aplicaciones, tecnología y riesgos, decisión registrada (ADR) y verificación con pruebas |
| Excepciones | toda excepción a un principio (P1 a P8) se aprueba con fecha de vencimiento y plan de corrección |
| Criterios de aprobación | 1) no rompe una RN vigente ni sus pruebas; 2) respeta mínimo privilegio y privacidad; 3) tiene script repetible (`database/init/1X_*.sql`) o IaC; 4) actualiza la matriz de trazabilidad |

## 4.6 Registro de decisiones de arquitectura (ADR)

| ADR | Decisión | Alternativas | Motivo | Estado |
|---|---|---|---|---|
| ADR-01 | PostgreSQL como única fuente transaccional (RDS en AWS) | DynamoDB; varias bases | relaciones fuertes, transacciones ACID, SQL avanzado (P1) | aceptada |
| ADR-02 | Reglas de negocio en triggers y procedimientos | reglas en la API | no se pueden saltar; un solo lugar (P2) | aceptada |
| ADR-03 | SQL explícito con psycopg 3, sin ORM | SQLAlchemy | control de consultas y planes; objetivo académico de BD | aceptada |
| ADR-04 | JWT sin estado y roles en la base | sesiones en el servidor | la API escala horizontalmente sin estado compartido | aceptada |
| ADR-05 | Evidencias en S3 con URL firmada y rol IAM | archivos en la base | la base no crece; no hay llaves en el código | aceptada |
| ADR-06 | Edmonds-Karp para el flujo máximo | Ford-Fulkerson con DFS, Dinic | cota polinomial independiente de las capacidades; simple de verificar | aceptada |
| ADR-07 | Endpoint público solo de agregados | sin página pública | transparencia sin exponer datos (P6) | aceptada |
| ADR-08 | Solicitud con modalidad RECOLECCIÓN o ENTREGA (RN-09) | solo recolección | inclusión de generadores sin transporte (análisis ético) | aceptada |
| ADR-09 | RN-10: borrado certificado antes de asignar | sin control | riesgo de privacidad R1 | **propuesta** al ARB |
| ADR-10 | EC2 con Auto Scaling (2 zonas) detrás de ALB y CloudFront; RDS Multi-AZ | ECS desde el inicio; una sola instancia | menor complejidad para el MVP sin punto único de falla (sección 7.2 del PDF) | aceptada (ARB-01, [05_acta_arb.md](05_acta_arb.md)) |
| ADR-11 | `lock_timeout` de 3 s y respuesta 409 ante 40P01, 55P03 y 40001 | dejar el 500; reintento automático en la API | el usuario recibe un mensaje claro y reintenta; la transacción ya se revirtió | aceptada (ARB-01) |

## 4.7 Métricas de gobierno

| Métrica | Fuente | Umbral |
|---|---|---|
| Pruebas automatizadas que pasan | `pytest`, `database/tests/*` | 100 % antes de cada fusión a `main` |
| Requisitos con prueba y evidencia | `docs/matriz_trazabilidad.md` | ≥ 95 % |
| Cambios de datos sin autor en la auditoría | `auditoria.usuario_id IS NULL` desde la API | 0 |
| Equipos sin cerrar con más de 90 días | `v_trazabilidad_dispositivo` | tendencia a la baja |
| Capacidad utilizada del taller | `/indicadores/detalle` | alerta al 80 % |
| Excepciones a principios abiertas y vencidas | actas del ARB | 0 |
| Costo mensual de la nube contra el presupuesto | AWS Budgets | ≤ 100 % |
