# RNF-01 · Rendimiento repetido en AWS (2026-12-14)

**Dónde se midió:** desde un equipo en casa (Ecuador) contra `https://d18beayjd8blua.cloudfront.net/api`
(CloudFront → ALB → ECS Fargate → RDS Multi-AZ en us-east-1), con
`backend/scripts/medir_rendimiento.py` (50 peticiones secuenciales por operación + 10 clientes concurrentes).
El script abre una conexión HTTPS nueva en cada petición, así que **cada medida incluye ~300 ms de red**
(ida y vuelta Ecuador–Virginia más el saludo TLS); por eso se reporta también el tiempo **del lado del
servidor** que mide el propio ALB (`TargetResponseTime`).

## Lado del servidor (CloudWatch, métrica del ALB)

| Servicio | p50 | p95 | Errores 5xx |
|---|---:|---:|---:|
| trazabilidad (dispositivos, lotes, trazabilidad) | 9 ms | 26 ms | 0 |
| indicadores (resumen público, detalle) | 9 ms | 14 ms | 0 |
| auth con 0,25 vCPU (primera medición) | 1 085 ms | 15 675 ms con 10 a la vez | 0 |
| auth con 1 vCPU (ajuste aplicado) | 336 ms | 377 ms | 0 |

**Hallazgo y corrección:** el inicio de sesión usa bcrypt, que es lento a propósito para proteger las
contraseñas y consume CPU. Con 0,25 vCPU la tarea llegaba al 100 % de CPU y 10 inicios de sesión
simultáneos hacían fila (p95 de 15,9 s visto desde el cliente). Se le dio 1 vCPU y 2 GB al servicio
`auth` (`Mappings: Recursos` en `infrastructure/app.yml`); los otros cuatro servicios siguen con
0,25 vCPU porque responden en menos de 30 ms.

## Lado del cliente (salida del script, después del ajuste)

## Modo secuencial

| Operación | n | p50 (ms) | p95 (ms) | máx (ms) | errores | cumple |
|---|---:|---:|---:|---:|---:|:-:|
| Iniciar sesión | 50 | 714.8 | 829.3 | 921.4 | 0 (0%) | NO |
| Listar dispositivos | 50 | 397.8 | 483.5 | 495.8 | 0 (0%) | sí |
| Trazabilidad de un equipo | 50 | 307.5 | 403.9 | 482.3 | 0 (0%) | sí |
| Listar lotes | 50 | 309.6 | 557.4 | 1220.0 | 1 (2%) | NO |
| Indicadores (resumen) | 50 | 308.8 | 613.5 | 716.4 | 0 (0%) | NO |
| Indicadores (detalle) | 50 | 313.0 | 497.6 | 607.7 | 0 (0%) | sí |
| Resumen público | 50 | 307.7 | 464.1 | 916.1 | 0 (0%) | sí |
| Flujo máximo (escenario 1) | 10 | 357.6 | 577.8 | 711.7 | 0 (0%) | NO |

## Modo 10 concurrentes

| Operación | n | p50 (ms) | p95 (ms) | máx (ms) | errores | cumple |
|---|---:|---:|---:|---:|---:|:-:|
| Iniciar sesión | 50 | 3180.0 | 4017.5 | 4197.6 | 0 (0%) | NO |
| Listar dispositivos | 50 | 321.8 | 531.2 | 734.7 | 0 (0%) | NO |
| Trazabilidad de un equipo | 50 | 399.8 | 432.5 | 1336.5 | 0 (0%) | sí |
| Listar lotes | 50 | 315.6 | 563.7 | 816.7 | 0 (0%) | NO |
| Indicadores (resumen) | 50 | 306.5 | 318.9 | 710.2 | 0 (0%) | sí |
| Indicadores (detalle) | 50 | 316.4 | 512.1 | 513.0 | 0 (0%) | NO |
| Resumen público | 50 | 312.1 | 571.1 | 617.5 | 0 (0%) | NO |
| Flujo máximo (escenario 1) | 10 | 444.7 | 497.8 | 498.0 | 0 (0%) | sí |

Resultado: hay operaciones fuera del objetivo

**Lectura:** las operaciones marcadas "NO" quedan entre 400 y 615 ms de p95 por la red (~300 ms de
piso), no por el servidor (p95 ≤ 26 ms). El único error (1 de 800) no llegó al ALB: el balanceador
registró 0 errores 5xx en toda la prueba, así que fue un corte de la conexión del equipo de medición.
El inicio de sesión con 10 usuarios a la vez sigue por encima del objetivo (p95 de 4,0 s, antes 15,9 s);
para bajarlo se puede activar el escalado automático también en `auth` o reducir el costo de bcrypt,
con su efecto en la seguridad.

Antes del ajuste (auth con 0,25 vCPU), desde el cliente: inicio de sesión p95 1 537 ms secuencial y
15 909 ms con 10 concurrentes.
