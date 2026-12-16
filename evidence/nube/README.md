# Evidencias del despliegue en AWS

Despliegue del 2026-12-14 en `us-east-1` (cuenta del equipo). Sistema publicado en
**https://d18beayjd8blua.cloudfront.net** (frontend y API en `/api`). Usuarios `@demo.local`, contraseña
demo documentada en el README. Detalle de la arquitectura y de cómo levantarla y apagarla:
[`infrastructure/README.md`](../../infrastructure/README.md).

| Caso / requisito | Resultado | Evidencia |
|---|---|---|
| CP-10 Conectividad (RF-CL-01..03) | ✅ Frontend y API por HTTPS desde internet; RDS resuelve a IP privada y no acepta conexiones de afuera; los servicios no están expuestos | `CP-10_conectividad.txt`, `punta_a_punta.txt`, `capturas/` |
| CP-11 IAM mínimo privilegio (RF-CL-04) | ✅ El rol de la app sube/lee/borra solo en `evidencias/*`; 7 acciones fuera de eso denegadas | `CP-11_iam_rol_de_la_app.txt` |
| CP-12 IaC (RF-CL-05, RNF-09) | ✅ 2 pilas de CloudFormation (66 recursos), base cargada desde `database/init/`, 3 ciclos de CI/CD | `CP-12_iac.md` |
| CP-13 Monitoreo (RF-CL-06) | ✅ Caída inyectada: log 503 en CloudWatch Logs, métrica 5xx, alarmas OK → ALARM → OK; se encontró y corrigió una alarma que no saltaba | `CP-13_monitoreo.txt` |
| RF-CL-07 CI/CD, contenedores, escalabilidad, costos | ✅ CodeBuild → ECR/S3 → ECS sin cortes; escalado automático de trazabilidad (1–3); costos estimados | `CP-12_iac.md`, `infrastructure/README.md` §Costos |
| Microservicios independientes | ✅ Un Dockerfile, un repositorio de ECR y una versión por servicio; se actualizó solo `red` sin tocar los otros cuatro | `microservicios_independientes.md` |
| Pruebas de la API contra la nube | ✅ 39 aprobadas, 2 omitidas con motivo (necesitan acceso directo a la base o cambiar la configuración del proceso) | `pruebas_api_nube.txt` |
| RNF-01 Rendimiento en AWS | 🟡 Servidor p95 ≤ 26 ms (auth 377 ms); desde el cliente pesa la red (~300 ms); 10 inicios de sesión simultáneos p95 4,0 s | `RNF-01_rendimiento_aws.md` |
| CP-09 Integración matemática contra RDS | ✅ `test_flujo_maximo_por_escenario` y `test_red_usa_el_ultimo_calculo_y_marca_el_corte` aprobados contra la API en AWS (RDS) | `pruebas_api_nube.txt` |

## Capturas (`capturas/`)

| Archivo | Qué muestra |
|---|---|
| `01_pagina_publica.png` | Página pública servida por CloudFront con datos en vivo de RDS (89 equipos) |
| `02_sistema_tras_login.png` | Sistema después de iniciar sesión como administrador |
| `03_dispositivos.png` | Lista de dispositivos paginada de 10 en 10 |
| `04_hoja_dispositivo_evidencias.png` | Hoja del equipo con sus evidencias |
| `05_visor_evidencia_desde_s3.png` | Evidencia sintética abierta desde S3 privado con URL prefirmada |

Los archivos no contienen tokens, firmas ni contraseñas (las URL prefirmadas y el JWT se omiten).
