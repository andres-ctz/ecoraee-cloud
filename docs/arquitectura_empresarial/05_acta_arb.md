# 5. Acta del Architecture Review Board (ARB)

Evidencia de gobierno (RF-AE-06, sección 10.4 del documento). Aplica el procedimiento de
[`04_brechas_roadmap_gobierno.md`](04_brechas_roadmap_gobierno.md) §4.5: solicitud de cambio,
análisis de impacto, decisión registrada como ADR y verificación con pruebas.

> **Borrador.** Los campos marcados **[equipo]** (fecha, asistentes, firmas) los completa el
> equipo cuando realice la sesión. Las decisiones propuestas se basan en el estado del
> repositorio al 2026-12-09.

## Datos de la sesión

| Campo | Valor |
|---|---|
| Sesión | ARB-01 (revisión previa a la defensa) |
| Fecha y modalidad | **[equipo]** |
| Preside | coordinación del proyecto **[equipo]** |
| Asistentes | responsable de datos, responsable de nube, responsable de innovación social, representante de usuarios **[equipo]** |
| Quórum | 4 de 5 integrantes, incluida la presidencia |

## Agenda

1. Seguimiento de la hoja de ruta y de las brechas B1–B15.
2. Solicitud de cambio SC-01: manejo de conflictos de concurrencia en la API (ADR-11).
3. Solicitud de cambio SC-02: arquitectura de despliegue en AWS (ADR-10).
4. Solicitud de cambio SC-03: RN-10, borrado certificado antes de asignar (ADR-09).
5. Excepciones a principios y riesgos abiertos.

## 1. Seguimiento

| Indicador (§4.7) | Valor | Umbral | Estado |
|---|---|---|:-:|
| Pruebas automatizadas que pasan | API 40/40, algoritmo 6/6, SQL todas | 100 % | cumple |
| Requisitos con evidencia en la matriz | 20 completos, 19 parciales, 7 pendientes de AWS (de 46) | todos antes de la defensa | en curso |
| Excepciones a principios abiertas y vencidas | 0 | 0 | cumple |

Brechas B1–B11 (datos, reglas, API, red, interfaz, transacciones, optimización): cerradas.
Abiertas: B12 infraestructura en la nube y B13 CI/CD (WP6, último paquete de trabajo); B14 RN-10
y B15 vista de la entidad beneficiaria (WP7, propuestas; ver SC-03).

## 2. SC-01 · Conflictos de concurrencia (ADR-11)

- **Problema:** ante un interbloqueo (40P01) o un bloqueo no disponible (55P03), la API respondía
  500; sin `lock_timeout`, una petición podía quedar esperando sin límite.
- **Impacto:** aplicaciones (API) y experiencia de usuario; no cambia datos, reglas ni rutas.
- **Propuesta:** `lock_timeout` de 3 s en las conexiones; respuesta 409 con un mensaje para
  reintentar ante 40P01, 55P03 y 40001.
- **Criterios §4.5:** 1) no rompe ninguna RN ni sus pruebas ✔ 2) no cambia permisos ✔
  3) cambio versionado ✔ 4) matriz y plan de pruebas actualizados ✔
- **Verificación:** `backend/tests/test_concurrencia.py` (bloqueo real desde otra sesión → 409,
  sin cambios, reintento correcto).
- **Decisión:** **aprobada**, ADR-11 aceptada.

## 3. SC-02 · Arquitectura de despliegue en AWS (ADR-10)

- **Problema:** ADR-10 quedó abierta ("EC2 y evolución a ECS") hasta tener la arquitectura cloud.
- **Propuesta del responsable de nube:** us-east-1, VPC `10.20.0.0/16` en dos zonas; CloudFront
  con un solo dominio (`/` → S3 privado con OAC, `/api/*` → ALB); Auto Scaling de EC2 t3.micro
  (mín. 2, máx. 4) en subredes privadas; RDS PostgreSQL Multi-AZ; evidencias en S3 privado con
  URLs prefirmadas por VPC endpoint; cadena SG-ALB → SG-App → SG-RDS; rol IAM sin access keys;
  CloudWatch y SNS; un solo NAT.
- **Impacto:** tecnología; resuelve RNF-02 (sin punto único de falla en cómputo y datos), RNF-03
  (red privada y mínimo privilegio) y RNF-08 (controles de costo).
- **Riesgo:** costo de NAT, ALB y RDS Multi-AZ. **Mitigación:** Multi-AZ solo en la demostración,
  presupuesto con alarmas y apagado tras las pruebas.
- **Decisión:** **aprobada**; ADR-10 pasa a "aceptada: EC2 con Auto Scaling detrás de ALB y
  CloudFront". ECS queda como evolución futura. Condición: CP-10 a CP-13 deben pasar con las
  plantillas de CloudFormation antes de la defensa.

## 4. SC-03 · RN-10 borrado certificado (ADR-09)

- **Origen:** riesgo de privacidad R1 (`innovation/03_etica_y_riesgos.md`): los equipos donados
  pueden conservar datos de sus usuarios anteriores.
- **Propuesta:** un equipo no pasa a ASIGNADO sin una evidencia con propósito BORRADO
  (b → (k ∧ s)); se implementaría en el mismo trigger que RN-04, en un script `10_*.sql`.
- **Impacto:** datos (nuevo propósito de evidencia), reglas, proceso del taller y pruebas.
- **Decisión:** **aprobada para la siguiente iteración**, después del despliegue. Hasta entonces
  se registra como riesgo aceptado con control manual: el técnico sube el certificado de borrado
  como evidencia de evaluación.

## 5. Excepciones y riesgos

| Tema | Decisión |
|---|---|
| Excepciones a principios | ninguna solicitada |
| Riesgo "AWS no está listo para la defensa" | se mantiene; respaldo: demo local con Docker |
| Prueba con usuarios reales (CP-15) | asignada al representante de usuarios, antes de la defensa |

## Acuerdos

| # | Acuerdo | Responsable | Fecha |
|---|---|---|---|
| A1 | Fusionar SC-01 a `main` | responsable de datos | **[equipo]** |
| A2 | Plantillas de CloudFormation y despliegue según SC-02 | responsable de nube | **[equipo]** |
| A3 | Sesión de usabilidad con 3 a 5 usuarios (CP-15) | representante de usuarios | **[equipo]** |
| A4 | Implementar RN-10 en `10_*.sql` | responsable de datos | siguiente iteración |

**Firmas:** **[equipo]**
