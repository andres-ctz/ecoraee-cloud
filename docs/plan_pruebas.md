# Plan y resultados de pruebas (CP-01 a CP-15)

Sección 10.1 del documento del Proyecto Integrador. Cada caso incluye el propósito, las
precondiciones, los datos, los pasos, el resultado esperado, el resultado obtenido, la evidencia y
el estado.

**Entorno de la ejecución (2026-12-09):** Linux x86_64 · PostgreSQL 16 en Docker · API FastAPI
(Python 3.15) en `localhost:8011` · frontend Vite en `localhost:5180` · base demo con datos
sintéticos (`@demo.local`). Las pruebas de la API crean sus propios lotes y equipos sobre la base
demo, por eso los conteos crecen entre ejecuciones.

**Estados:** ✅ aprobado · 🟡 parcial · ⏳ pendiente (depende del despliegue en AWS).

## Resumen

| ID | Prueba | Estado | Evidencia principal |
|---|---|:-:|---|
| CP-01 | Acceso por rol | ✅ | `evidence/integracion/pytest_api.txt` |
| CP-02 | Registro y lote | ✅ | `evidence/integracion/pytest_api.txt`, `evidence/base_datos/01_verificacion.txt` |
| CP-03 | Transición de estado | ✅ | `evidence/base_datos/01_verificacion.txt`, `pytest_api.txt` |
| CP-04 | Integridad referencial | ✅ | `evidence/base_datos/05_acid.txt`, `pytest_api.txt` |
| CP-05 | Transacción | ✅ | `evidence/base_datos/05_acid.txt`, `02_reglas.txt`, `capturas/CP-05_transferencias.png` |
| CP-06 | Optimización SQL | ✅ | `evidence/base_datos/CP-06_comparacion_planes.txt` |
| CP-07 | Flujo máximo | ✅ | `evidence/integracion/pytest_flujo_maximo.txt` |
| CP-08 | Corte mínimo | ✅ | `pytest_flujo_maximo.txt`, `evidence/base_datos/03_vistas_indices.txt` |
| CP-09 | Integración matemática | ✅ | `pytest_api.txt`, `nube/pruebas_api_nube.txt` (RDS), `capturas/CP-07_CP-08_CP-09_red_flujo_corte_minimo.png` |
| CP-10 | Conectividad cloud | ✅ | `nube/CP-10_conectividad.txt`, `nube/punta_a_punta.txt` |
| CP-11 | IAM | ✅ | `nube/CP-11_iam_rol_de_la_app.txt` |
| CP-12 | IaC | ✅ | `nube/CP-12_iac.md` |
| CP-13 | Monitorización | ✅ | `nube/CP-13_monitoreo.txt` |
| CP-14 | Trazabilidad | ✅ | `pytest_api.txt`, `capturas/CP-14_trazabilidad_ciclo_completo.png` |
| CP-15 | Usabilidad e inclusión | 🟡 | `capturas/CP-15_*.png` |

Resultado global de la ejecución: **40/40 pruebas de la API**, **6/6 del algoritmo** y **todas
las comprobaciones SQL** (reglas, vistas e índices, solicitudes, ACID, concurrencia, respaldo).

---

## CP-01 · Acceso por rol

- **Propósito:** comprobar que cada rol accede solo a lo que le corresponde (RF-INT-01, RNF-03).
- **Precondiciones:** base demo levantada; usuarios demo de los seis roles con la contraseña demo.
- **Datos:** un usuario por rol (administrador, coordinador, operador, técnico, generador, comité);
  credenciales incorrectas; petición sin token.
- **Pasos:** `test_login_correcto_e_incorrecto`, `test_sin_token_es_401`, `test_cp01_acceso_por_rol`,
  `test_generador_solo_ve_lo_suyo`, `test_permisos_por_rol`, `test_generador_no_ve_evidencias_de_otra_organizacion`.
- **Esperado:** login correcto devuelve un JWT; sin token → 401; rol no autorizado → 403; el
  generador solo ve los datos de su organización.
- **Obtenido:** las seis pruebas pasan. La matriz de acceso está en `backend/app/deps.py`
  (`require_roles`) y en `docs/arquitectura_empresarial/03_to_be.md` (roles y separación de funciones).
- **Evidencia:** `evidence/integracion/pytest_api.txt`.
- **Estado:** ✅

## CP-02 · Registro y lote

- **Propósito:** persistir dispositivos y lotes sin duplicados (RF-INT-02, RF-BD-02).
- **Precondiciones:** organización generadora y categorías del catálogo.
- **Datos:** lote con equipos de serie aleatoria; la misma serie repetida; peso inválido.
- **Pasos:** `test_cp02_registro_y_duplicado`, `test_peso_invalido_es_422`; en SQL, la prueba
  "duplicado de serie" de `database/tests/01_verificacion.sql`.
- **Esperado:** el registro válido se guarda; la serie duplicada se rechaza (409) por la
  restricción `UNIQUE`; un peso ≤ 0 se rechaza (422).
- **Obtenido:** como se esperaba. Además, A1 de `05_acid.sql` muestra que si un equipo del lote es
  inválido, no queda ni el lote ni los equipos válidos.
- **Evidencia:** `evidence/integracion/pytest_api.txt`, `evidence/base_datos/01_verificacion.txt`,
  `evidence/capturas/RF-INT-02_dispositivos.png`.
- **Estado:** ✅

## CP-03 · Transición de estado

- **Propósito:** admitir solo las transiciones del ciclo de vida (RN-01, `fn_cambiar_estado`).
- **Precondiciones:** dispositivo en REGISTRADO.
- **Datos:** secuencia válida REGISTRADO → RECOLECTADO → EVALUADO → … → CERRADO; saltos inválidos.
- **Pasos:** `test_ciclo_completo_hasta_asignado`, `test_cp03_transicion_invalida`,
  `test_no_se_puede_evaluar_antes_de_recibir`, `test_rn04_no_recuperable_no_se_asigna`,
  `test_recepcion_dos_veces_es_conflicto`; en SQL, `01_verificacion.sql` y `02_reglas.sql`.
- **Esperado:** las transiciones válidas se registran en `historial_estado`; las inválidas
  devuelven 409 con el código de regla.
- **Obtenido:** "Transición no permitida … REGISTRADO -> CERRADO" y el estado no cambia (rollback).
  RN-02, RN-04 y RN-08 bloquean evaluación sin técnico, asignación de no recuperables y cierres
  sin destino correcto.
- **Evidencia:** `evidence/base_datos/01_verificacion.txt`, `02_reglas.txt`, `pytest_api.txt`.
- **Estado:** ✅

## CP-04 · Integridad referencial

- **Propósito:** proteger las relaciones al eliminar o modificar datos (RF-BD-02).
- **Precondiciones:** equipo con evidencias e historial.
- **Datos:** equipo con organización inexistente; borrado de un equipo con evidencias; edición de
  un equipo ya recolectado.
- **Pasos:** C2 de `05_acid.sql`; `test_no_se_elimina_equipo_con_evidencias`,
  `test_no_se_edita_ni_elimina_tras_la_recoleccion`, `test_actualizar_y_eliminar_dispositivo`.
- **Esperado:** las claves foráneas rechazan referencias inexistentes; la política definida
  impide borrar o editar equipos que ya tienen historia.
- **Obtenido:** "violates foreign key constraint dispositivo_organizacion_generadora_id_fkey"; la
  API responde 409 al borrar con evidencias o editar tras la recolección.
- **Evidencia:** `evidence/base_datos/05_acid.txt`, `evidence/integracion/pytest_api.txt`.
- **Estado:** ✅

## CP-05 · Transacción

- **Propósito:** un fallo durante una transferencia deshace todo, sin inventario inconsistente
  (RF-BD-07, RNF-04, RN-03, RN-05, RN-06).
- **Precondiciones:** dos equipos en el centro de origen; arista con capacidad disponible.
- **Datos:** transferencia que supera la capacidad (60 kg sobre 40 kg disponibles); transferencia
  con un equipo fuera del origen; transferencia sin evidencia.
- **Pasos:** A2, C3 y C4 de `05_acid.sql`; `sp_ejecutar_transferencia` en `02_reglas.sql`;
  `test_transferencia_atomica_con_evidencia`, `test_transferencia_rechaza_origen_incorrecto_y_exceso_de_capacidad`.
- **Esperado:** rechazo con RN-05/RN-03; los equipos siguen en el origen y la transferencia en
  PENDIENTE; cuando sí se ejecuta, origen −1, destino +1 y total constante.
- **Obtenido:** como se esperaba; la transferencia queda en la auditoría. La concurrencia
  (bloqueo de fila, `lock_timeout`, interbloqueo 40P01) y el respaldo con recuperación también
  pasan. En la API, `test_registro_bloqueado_es_409_y_se_puede_reintentar` comprueba que un
  equipo bloqueado por otra sesión devuelve 409 tras el `lock_timeout` de 3 s, sin dejar cambios.
- **Evidencia:** `evidence/base_datos/05_acid.txt`, `05_concurrencia.txt`,
  `respaldo_y_recuperacion.txt`, `02_reglas.txt`, `evidence/capturas/CP-05_transferencias.png`;
  análisis en `docs/base_datos/pruebas_acid.md`.
- **Estado:** ✅

## CP-06 · Optimización SQL

- **Propósito:** mostrar que los índices mejoran el plan o el tiempo (RF-BD-06).
- **Precondiciones:** índices de `08_indices.sql`; volumen sintético dentro de una transacción
  revertida (no altera la base demo).
- **Datos:** tres consultas frecuentes (historial de un equipo, inventario de un centro, auditoría
  de un registro).
- **Pasos:** `database/optimizacion/comparacion_planes.sql` (EXPLAIN ANALYZE sin y con índices).
- **Esperado:** el plan cambia de Seq Scan a Index Scan y baja el costo.
- **Obtenido:**

  | Consulta | Plan antes → después | Costo antes → después | Tiempo antes → después (ms) |
  |---|---|---:|---:|
  | Q1 Historial de un equipo | Seq Scan → Index Scan | 9 292,4 → 24,1 | 15,03 → 0,006 |
  | Q2 Inventario de un centro | Seq Scan → Bitmap Index Scan | 2 847,3 → 1 464,7 | 6,74 → 0,66 |
  | Q3 Auditoría de un registro | Seq Scan → Index Scan | 7 445,6 → 8,4 | 14,51 → 0,007 |

  Los tiempos varían entre ejecuciones; la mejora de plan y costo es estable. La justificación de
  cada índice está en `docs/base_datos/informe_normalizacion_indices.md`.
- **Evidencia:** `evidence/base_datos/CP-06_comparacion_planes.txt`.
- **Estado:** ✅

## CP-07 · Flujo máximo

- **Propósito:** validar Edmonds-Karp contra un cálculo manual (RF-MD-04).
- **Precondiciones:** ninguna (sin base).
- **Datos:** redes pequeñas conocidas en `math/test_flujo_maximo.py`.
- **Pasos:** `cd math && pytest -q`.
- **Esperado:** el flujo coincide con el cálculo a mano y respeta capacidad y conservación.
- **Obtenido:** 6/6 pruebas pasan. El cálculo manual del escenario base (105 kg/mes) está en
  `docs/matematicas/formalizacion_y_red.md`.
- **Evidencia:** `evidence/integracion/pytest_flujo_maximo.txt`.
- **Estado:** ✅

## CP-08 · Corte mínimo

- **Propósito:** identificar las aristas críticas (RF-MD-04, RF-MD-05).
- **Datos:** los tres escenarios de `05_escenarios.sql` (base, ampliado, falla del taller).
- **Pasos:** pruebas de corte en `math/test_flujo_maximo.py`; `v_cuellos_botella` en
  `03_vistas_indices.sql`; `python3 math/comparar_escenarios.py`.
- **Esperado:** capacidad del corte mínimo = flujo máximo (teorema de flujo máximo–corte mínimo).
- **Obtenido:** base 105 = 105, ampliado 150 = 150, falla del taller 45 = 45 kg/mes; las aristas
  saturadas del corte aparecen en `v_cuellos_botella` y en la pantalla Red.
- **Evidencia:** `evidence/integracion/pytest_flujo_maximo.txt`,
  `evidence/base_datos/03_vistas_indices.txt`, `math/resultados/comparacion_escenarios.md`.
- **Estado:** ✅

## CP-09 · Integración matemática

- **Propósito:** el algoritmo procesa datos de red leídos de la base (RF-INT-04).
- **Precondiciones:** escenarios y aristas cargados en `arista_red`.
- **Pasos:** `test_flujo_maximo_por_escenario`, `test_red_usa_el_ultimo_calculo_y_marca_el_corte`;
  en la interfaz, pestaña Red con cada escenario.
- **Esperado:** resultados válidos (flujo por arista ≤ capacidad, corte marcado) y guardados.
- **Obtenido:** correcto contra PostgreSQL local y, el 2026-12-14, contra **RDS en AWS** (las dos
  pruebas pasan por CloudFront → ALB → servicio `red` → RDS; flujos 105, 150 y 45).
- **Evidencia:** `evidence/integracion/pytest_api.txt`, `evidence/nube/pruebas_api_nube.txt`,
  `evidence/capturas/CP-07_CP-08_CP-09_red_flujo_corte_minimo.png`.
- **Estado:** ✅

## CP-10 · Conectividad cloud ✅

- **Propósito:** frontend, API y RDS se comunican solo por los caminos autorizados (RF-CL-02, RF-CL-03).
- **Pasos previstos:** desde internet, abrir el frontend y usar la API; intentar conectar a RDS
  directamente (debe fallar: subred privada y grupo de seguridad que solo admite a la API).
- **Obtenido:** frontend y API responden por HTTPS desde internet (`https://d18beayjd8blua.cloudfront.net`,
  HTTP → HTTPS 301); el nombre de RDS resuelve a una IP privada (10.20.12.76) y la conexión al 5432
  desde internet no responde; el puerto 8000 de los servicios no está expuesto; sin token, 401.
- **Evidencia:** `evidence/nube/CP-10_conectividad.txt`, `punta_a_punta.txt`, `capturas/`. **Estado:** ✅

## CP-11 · IAM ✅

- **Propósito:** aplicar mínimo privilegio (RF-CL-04).
- **Pasos previstos:** con el rol de la instancia, subir una evidencia al bucket (permitido) e
  intentar listar o borrar otro bucket (denegado: `AccessDenied`).
- **Obtenido:** con el rol de la app (`ecoraee-ecs-tarea`, en una tarea de ECS) subir, leer y borrar
  en `evidencias/*` se permite; escribir fuera del prefijo, listar buckets, tocar el frontend, leer el
  secreto de la base y ver EC2 se niegan (`AccessDenied`).
- **Evidencia:** `evidence/nube/CP-11_iam_rol_de_la_app.txt`. **Estado:** ✅

## CP-12 · IaC ✅

- **Propósito:** recrear los recursos principales desde las plantillas sin pasos ocultos
  (RF-CL-05, RNF-09).
- **Pasos previstos:** crear la pila de CloudFormation desde cero, aplicar los scripts de
  `database/init/` y verificar con CP-10.
- **Obtenido:** pilas `ecoraee-base` (13 recursos) y `ecoraee-app` (53) creadas desde las plantillas;
  la base se cargó con los 9 scripts sin cambios; 3 ciclos de CI/CD sin cortar el servicio. La red base
  (VPC, subredes, security groups) ya existía y se reutiliza por parámetro.
- **Evidencia:** `evidence/nube/CP-12_iac.md`. **Estado:** ✅

## CP-13 · Monitorización ✅

- **Propósito:** log, métrica y alarma observables (RF-CL-06).
- **Pasos previstos:** forzar errores 5xx o un umbral de CPU y comprobar el log en CloudWatch Logs,
  la métrica y el cambio de estado de la alarma.
- **Obtenido:** con trazabilidad bajado a 0 tareas, evidencias respondió 503 (log en CloudWatch Logs),
  la métrica de 5xx subió y `ecoraee-api-errores-5xx` pasó de OK a ALARM y volvió a OK al restaurar.
  La alarma por `HealthyHostCount` no saltó (el ALB deja de publicarla con el grupo vacío); se agregó
  `ecoraee-alb-sin-destinos` y en la repetición pasó a ALARM.
- **Evidencia:** `evidence/nube/CP-13_monitoreo.txt`. **Estado:** ✅

## CP-14 · Trazabilidad

- **Propósito:** historial ordenado y destino final verificable de punta a punta (RF-INT-03).
- **Precondiciones:** lote recibido en un centro de acopio.
- **Pasos:** `test_ciclo_completo_hasta_asignado`, `test_cierre_de_trazabilidad`,
  `test_cierre_no_se_hace_desde_el_endpoint_generico`; en la interfaz, el detalle del equipo
  SN-DEMO-0001.
- **Esperado:** registro → recolección → evaluación → tratamiento → asignación → cierre, con fecha,
  actor y evidencia en cada paso; el cierre solo por `sp_cerrar_trazabilidad` (RN-08).
- **Obtenido:** el equipo SN-DEMO-0001 muestra el historial completo y "Trazabilidad cerrada:
  Reacondicionado asignado en Fundación Tecnología para Todos", con la evidencia `cierre.jpg`.
  `v_trazabilidad_dispositivo` devuelve una fila por equipo.
- **Evidencia:** `evidence/integracion/pytest_api.txt`,
  `evidence/capturas/CP-14_trazabilidad_ciclo_completo.png`, `evidence/base_datos/01_verificacion.txt`.
- **Estado:** ✅

## CP-15 · Usabilidad e inclusión

- **Propósito:** detectar barreras de uso y aplicar mejoras (RNF-07).
- **Lo que se hizo:** revisión por recorrido de tareas con perfiles simulados (generador con poca
  experiencia digital en móvil; operador de centro; coordinador), en escritorio (1440 px) y móvil
  (390 px).
- **Barreras encontradas y mejoras aplicadas:**

  | Barrera | Mejora | Estado |
  |---|---|:-:|
  | Solicitud "Programada" con el mismo color que "Recibida" | Chip con contorno distinto | ✅ |
  | En móvil la columna Lote quedaba muy angosta | La tabla se desplaza dentro de su contenedor; la página no se desplaza en horizontal (verificado: `scrollX` = 0) | ✅ |
  | El generador podía elegir lotes que la regla RN-09 rechazaría | El formulario solo ofrece lotes sin recibir y sin solicitud activa | ✅ |

- **Comprobado sin cambios:** el error de acceso explica qué revisar ("Revisa que el correo termine
  en @demo.local …") y se anuncia a lectores de pantalla (`role="alert"`, `aria-invalid`); los
  estados se muestran con etiquetas legibles ("Cerrado", "Reacondicionamiento") en lugar de los
  códigos de la base; la persona sin acceso digital puede usar la modalidad ENTREGA con registro
  asistido (riesgo R8 de `innovation/03_etica_y_riesgos.md`).
- **Falta: sesión con usuarios reales.** Protocolo propuesto:
  1. 3 a 5 participantes: al menos una persona de un hogar u organización generadora con poca
     experiencia digital (en su propio teléfono) y una persona operadora de centro.
  2. Tareas: (a) registrar un lote con dos equipos; (b) pedir su recolección; (c) como operador,
     programarla y recibirla; (d) encontrar dónde terminó un equipo cerrado.
  3. Medir por tarea: éxito sin ayuda, tiempo y errores; al final, el cuestionario SUS (10 ítems).
  4. Registrar cada barrera en la tabla de defectos de abajo, corregir y volver a probar.
- **Evidencia:** `evidence/capturas/CP-15_movil_error_de_acceso.png`,
  `evidence/capturas/CP-15_movil_solicitudes_generador.png`.
- **Estado:** 🟡

## Defectos registrados y vueltos a probar

| Defecto | Detectado en | Corrección | Reprueba |
|---|---|---|---|
| Programada y Recibida se confundían | CP-15 | chip propio para Programada | ✅ captura móvil |
| Tabla de solicitudes ilegible en móvil | CP-15 | desplazamiento horizontal contenido | ✅ `scrollX` = 0 |
| La API respondía 500 ante interbloqueo (40P01) o bloqueo no disponible (55P03), y sin `lock_timeout` una petición podía quedar esperando indefinidamente | CP-05 / revisión de `main.py` | `lock_timeout` de 3 s en el pool y manejador que responde 409 con mensaje de reintento | ✅ `test_concurrencia.py` |
| Fila de roles en AE decía que el administrador podía evaluar | revisión de documentos | solo el técnico evalúa (RN-02) | ✅ `02_reglas.txt` |

## Limitaciones

- CP-10 a CP-13 se ejecutaron en AWS el 2026-12-14; la red base se había creado a mano antes y
  las plantillas la reutilizan.
- CP-06 se midió en un equipo local. RNF-01 se repitió en AWS (`evidence/nube/RNF-01_rendimiento_aws.md`):
  el servidor responde en ≤ 26 ms (p95), pero desde Ecuador la red suma ~300 ms y 10 inicios de sesión
  simultáneos tardan 4 s (p95).
- CP-15 no incluye aún pruebas con usuarios reales.
