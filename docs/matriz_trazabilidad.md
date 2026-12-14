# Matriz de trazabilidad

Entregable integrado de la sección 9.6: **objetivo → requisito → componente → prueba → evidencia**.
Cada fila enlaza un requisito del documento del Proyecto Integrador con el código o documento que
lo implementa, la prueba que lo verifica y el archivo de evidencia. El detalle de cada prueba
está en [`plan_pruebas.md`](plan_pruebas.md) y el índice de archivos en
[`../evidence/README.md`](../evidence/README.md).

**Estado al 2026-12-14 (desplegado en AWS):** ✅ cumple con evidencia · 🟡 parcial · ⏳ pendiente del despliegue en AWS.

## Objetivos (sección 2.2)

| Código | Objetivo específico |
|---|---|
| **OE-MD** | Formalizar las reglas con lógica y relaciones, y modelar la red como grafo para flujo máximo y corte mínimo. |
| **OE-CL** | Desplegar en AWS con cómputo, almacenamiento, red, identidad, base de datos, monitorización e IaC. |
| **OE-BD** | Base de datos normalizada, íntegra y transaccional, con consultas, vistas, procedimientos, índices y recuperación. |
| **OE-IN** | Evaluar el valor social, ético y ambiental de la solución. |
| **OE-AE** | Modelar negocio, información, aplicaciones y tecnología con un marco, BPMN, brechas, gobierno y hoja de ruta. |
| **OE-INT** | Integrar todo en un MVP funcional y trazable de objetivos a evidencias. |

## Estructuras Matemáticas Discretas (OE-MD)

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RF-MD-01 Cinco reglas en lógica proposicional | `docs/matematicas/formalizacion_y_red.md` (RN-02..RN-09, tablas de verdad); triggers en `database/init/06_reglas.sql`, `09_solicitudes.sql` | CP-03 | `evidence/base_datos/02_reglas.txt`, `04_solicitudes.txt` | ✅ |
| RF-MD-02 Conjuntos, relaciones y funciones | `docs/matematicas/formalizacion_y_red.md` | revisión del documento | el documento | ✅ |
| RF-MD-03 Grafo dirigido con capacidades | `docs/matematicas/formalizacion_y_red.md`; tabla `arista_red`; `database/init/05_escenarios.sql` | CP-09 | `evidence/capturas/CP-07_CP-08_CP-09_red_flujo_corte_minimo.png` | ✅ |
| RF-MD-04 Flujo máximo y corte mínimo | `math/flujo_maximo.py` (Edmonds-Karp) | CP-07, CP-08 | `evidence/integracion/pytest_flujo_maximo.txt` | ✅ |
| RF-MD-05 Comparación de escenarios | `math/comparar_escenarios.py`, `v_cuellos_botella` | CP-08 | `math/resultados/comparacion_escenarios.md`, `evidence/base_datos/03_vistas_indices.txt` | ✅ |

## Arquitectura en la Nube (OE-CL)

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RF-CL-01 Frontend en S3 | `infrastructure/app.yml` (S3 privado + CloudFront con OAC); `buildspec.yml` publica el build de `frontend/` | CP-10 | `evidence/nube/punta_a_punta.txt`, `capturas/01_pagina_publica.png` | ✅ |
| RF-CL-02 API en EC2/ECS conectada de forma segura | 5 servicios en ECS Fargate en subredes privadas detrás de un ALB y CloudFront (HTTPS) | CP-10 | `evidence/nube/CP-10_conectividad.txt`, `pruebas_api_nube.txt` | ✅ |
| RF-CL-03 VPC pública/privada, grupos de seguridad y rutas | VPC 10.20.0.0/16 en 2 zonas, NAT, cadena SG-ALB → SG-App → SG-RDS (`base.yml`, `app.yml`) | CP-10 | `evidence/nube/CP-10_conectividad.txt` | ✅ |
| RF-CL-04 IAM de mínimo privilegio | `infrastructure/`; `backend/app/storage.py` usa el rol de la instancia, sin claves | CP-11 | `evidence/nube/CP-11_iam_rol_de_la_app.txt` | ✅ |
| RF-CL-05 IaC con CloudFormation | `infrastructure/base.yml`, `app.yml` (2 pilas, 66 recursos) | CP-12 | `evidence/nube/CP-12_iac.md` | ✅ |
| RF-CL-06 Logs, métricas y alarmas | CloudWatch Logs `/ecs/ecoraee`, 4 alarmas, tema SNS, tablero `EcoRAEE` | CP-13 | `evidence/nube/CP-13_monitoreo.txt` | ✅ |
| RF-CL-07 CI/CD, contenedores, costos, escalabilidad | CodeBuild → ECR/S3 → ECS (`buildspec.yml`), escalado de trazabilidad 1–3, costos en `infrastructure/README.md` | 3 despliegues sin cortes | `evidence/nube/CP-12_iac.md` | ✅ |

> La arquitectura de despliegue definida por el equipo (diagrama AWS corregido) se incorporará en
> `infrastructure/` junto con las plantillas.

## Sistemas de Gestión de Bases de Datos (OE-BD)

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RF-BD-01 Modelos EER, relacional y físico | `docs/base_datos/modelo_datos.md`, `diccionario_datos.md` | revisión | los documentos | ✅ |
| RF-BD-02 Tablas, claves, restricciones e integridad | `database/init/01_ddl.sql` | CP-02, CP-04 | `evidence/base_datos/01_verificacion.txt`, `05_acid.txt` | ✅ |
| RF-BD-03 Normalización 3FN/BCNF | `docs/base_datos/informe_normalizacion_indices.md` | revisión | el documento | ✅ |
| RF-BD-04 Consultas, vistas, subconsultas, joins | `database/init/07_vistas.sql` (5 vistas); routers de la API | `03_vistas_indices.sql` | `evidence/base_datos/03_vistas_indices.txt` | ✅ |
| RF-BD-05 Procedimientos, funciones y triggers | `03_funciones.sql`, `06_reglas.sql`, `09_solicitudes.sql` | CP-03, CP-05 | `evidence/base_datos/02_reglas.txt`, `04_solicitudes.txt` | ✅ |
| RF-BD-06 Índices y planes antes/después | `database/init/08_indices.sql`, `database/optimizacion/comparacion_planes.sql` | CP-06 | `evidence/base_datos/CP-06_comparacion_planes.txt` | ✅ |
| RF-BD-07 ACID, concurrencia y recuperación | `database/tests/05_acid.sql`, `05_concurrencia.sh`, `database/respaldo/respaldo_y_recuperacion.sh` | CP-05 | `evidence/base_datos/05_acid.txt`, `05_concurrencia.txt`, `respaldo_y_recuperacion.txt`; `docs/base_datos/pruebas_acid.md` | ✅ |

## Innovación en la Sociedad (OE-IN)

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RF-IN-01 Actores, poder y exclusión | `innovation/01_actores_y_contexto.md` | revisión | el documento | 🟡 borrador |
| RF-IN-02 Top-down vs bottom-up | `innovation/02_top_down_bottom_up.md` | revisión | el documento | 🟡 borrador |
| RF-IN-03 Privacidad, acceso, propiedad, justicia ambiental | `innovation/03_etica_y_riesgos.md`; `/publico/resumen` solo agregados | `test_publico.py::test_es_publico_y_solo_agregados` | `evidence/integracion/pytest_api.txt`, `evidence/capturas/RF-INT-05_pagina_publica.png` | 🟡 borrador |
| RF-IN-04 Intervención con indicadores | `innovation/04_intervencion_e_indicadores.md` | revisión | el documento | 🟡 borrador |
| RF-IN-05 Escenario futuro y pitch en inglés | `innovation/05_escenario_futuro.md`, `06_executive_summary_and_pitch.md` | revisión | los documentos | 🟡 borrador |

## Arquitectura Empresarial e Industrial (OE-AE)

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RF-AE-01 Contexto, actores, capacidades, propuesta de valor | `docs/arquitectura_empresarial/01_marco_contexto_capacidades.md` | revisión | el documento | 🟡 borrador |
| RF-AE-02 AS-IS y TO-BE | `02_as_is.md`, `03_to_be.md` | revisión | los documentos | 🟡 borrador |
| RF-AE-03 BPMN | `02_as_is.md`, `03_to_be.md` (Mermaid) | revisión | los documentos | 🟡 borrador |
| RF-AE-04 Vistas de negocio, información, aplicaciones y tecnología | `03_to_be.md` | revisión | el documento | 🟡 vista tecnológica completa tras AWS |
| RF-AE-05 Marco (TOGAF) y brechas | `01_marco_contexto_capacidades.md`, `04_brechas_roadmap_gobierno.md` | revisión | los documentos | 🟡 borrador |
| RF-AE-06 Hoja de ruta y gobierno (ARB) | `04_brechas_roadmap_gobierno.md`, `05_acta_arb.md` | revisión | el documento | 🟡 borrador |

## Integración (OE-INT)

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RF-INT-01 Autenticación y roles | `backend/app/routers/auth.py`, `deps.py`, `security.py` (JWT, bcrypt) | CP-01 | `evidence/integracion/pytest_api.txt` | ✅ |
| RF-INT-02 Registro de dispositivos, lotes, evidencias, evaluaciones, movimientos y destinos | routers `dispositivos`, `evidencias`, `transferencias`, `solicitudes`; `frontend/src/App.jsx`, `Extras.jsx`, `Solicitudes.jsx` | CP-02, CP-05 | `pytest_api.txt`, `evidence/capturas/RF-INT-02_dispositivos.png`, `CP-05_transferencias.png` | ✅ |
| RF-INT-03 Trazabilidad consultable | `GET /dispositivos/{id}/trazabilidad`, `v_trazabilidad_dispositivo` | CP-14 | `evidence/capturas/CP-14_trazabilidad_ciclo_completo.png`, `pytest_api.txt` | ✅ |
| RF-INT-04 Flujo con datos de la base | `backend/app/routers/red.py` + `math/flujo_maximo.py` | CP-09 | `pytest_api.txt`, `evidence/nube/pruebas_api_nube.txt` (contra RDS), `evidence/capturas/CP-07_CP-08_CP-09_red_flujo_corte_minimo.png` | ✅ |
| RF-INT-05 Indicadores | `routers/indicadores.py`, `frontend/src/Indicadores.jsx`, página pública | `test_indicadores.py`, `test_publico.py` | `evidence/capturas/RF-INT-05_indicadores.png`, `RF-INT-05_pagina_publica.png` | ✅ |
| RF-INT-06 Repositorio, scripts y evidencias reproducibles | `README.md`, `CLAUDE.md`, `database/`, `evidence/README.md` | ejecución desde cero (`docker compose down -v && up -d`) | `evidence/base_datos/01_verificacion.txt` | ✅ |

## Requisitos no funcionales

| Requisito | Componente | Prueba | Evidencia | Estado |
|---|---|---|---|:-:|
| RNF-01 Rendimiento (p95 < 500 ms, 0 % errores) | `backend/scripts/medir_rendimiento.py` | 50 peticiones secuenciales + 10 clientes concurrentes | `evidence/integracion/RNF-01_rendimiento_api.md` (local), `evidence/nube/RNF-01_rendimiento_aws.md` (AWS: servidor p95 ≤ 26 ms, auth 377 ms; 10 inicios de sesión simultáneos p95 4 s) | 🟡 |
| RNF-02 Disponibilidad | respaldo y simulacro local; Multi-AZ y autoescalado en `infrastructure/` | respaldo y recuperación | `evidence/base_datos/respaldo_y_recuperacion.txt` | 🟡 |
| RNF-03 Seguridad | JWT + bcrypt, `require_roles`, validación de archivos, CORS; red y cifrado en AWS | CP-01, `test_evidencias.py` | `pytest_api.txt` | 🟡 red y TLS tras AWS |
| RNF-04 Integridad | restricciones, triggers, transacciones, auditoría | CP-04, CP-05 | `evidence/base_datos/05_acid.txt`, `02_reglas.txt` | ✅ |
| RNF-05 Escalabilidad | catálogos para centros y categorías; índices; diseño TO-BE | CP-06; escenario ampliado | `docs/arquitectura_empresarial/03_to_be.md`, `CP-06_comparacion_planes.txt` | 🟡 |
| RNF-06 Mantenibilidad | estructura modular, `.env` externo, scripts versionados, convenciones en `CLAUDE.md` | revisión | `README.md` | ✅ |
| RNF-07 Usabilidad y acceso | landing, sistema responsivo, mensajes con código de regla | CP-15 | `evidence/capturas/CP-15_*.png` | 🟡 |
| RNF-08 Costos | etiqueta `Proyecto=EcoRAEE`, estimación diaria y apagado en `infrastructure/README.md` (falta un presupuesto de AWS Budgets) | revisión | `infrastructure/README.md` §Costos | 🟡 |
| RNF-09 Reproducibilidad | `database/init/` (base desde cero); plantillas en `infrastructure/` | CP-12 | `docs/base_datos/modelo_datos.md` §5, `evidence/nube/CP-12_iac.md` | ✅ |
| RNF-10 Ética y datos | datos sintéticos, `/publico/resumen` solo agregados, propósito de evidencias por rol | `test_publico.py`, `test_proposito_segun_rol` | `innovation/03_etica_y_riesgos.md`, `pytest_api.txt` | ✅ |

## Resumen de cobertura

| Bloque | Requisitos | ✅ | 🟡 | ⏳ |
|---|---:|---:|---:|---:|
| Matemáticas | 5 | 5 | 0 | 0 |
| Nube | 7 | 7 | 0 | 0 |
| Bases de datos | 7 | 7 | 0 | 0 |
| Innovación | 5 | 0 | 5 | 0 |
| Arquitectura empresarial | 6 | 0 | 6 | 0 |
| Integración | 6 | 6 | 0 | 0 |
| No funcionales | 10 | 4 | 6 | 0 |
| **Total** | **46** | **29** | **17** | **0** |

Los 🟡 de Innovación y Arquitectura Empresarial son borradores completos que el equipo debe
revisar y hacer suyos. Ya no queda nada ⏳: el despliegue en AWS se hizo el 2026-12-14.
