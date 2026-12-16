# Microservicios independientes en ECS Fargate (2026-12-15)

Cada microservicio tiene su Dockerfile (`microservicios/<servicio>/Dockerfile`), su repositorio en
Amazon ECR, su servicio en ECS y su versión. La base de datos no se modificó.

| Servicio | Repositorio de ECR | Versión desplegada | Revisión de la tarea | Despliegue (UTC) |
|---|---|---|---|---|
| auth | `ecoraee/auth` | `v4-9f9a6f8` | 6 | 2026-12-16 02:20:02 |
| trazabilidad | `ecoraee/trazabilidad` | `v4-9f9a6f8` | 5 | 2026-12-16 02:20:02 |
| evidencias | `ecoraee/evidencias` | `v4-9f9a6f8` | 5 | 2026-12-16 02:20:02 |
| **red** | `ecoraee/red` | **`v5-red`** | 6 | **2026-12-16 02:29:20** |
| indicadores | `ecoraee/indicadores` | `v4-9f9a6f8` | 5 | 2026-12-16 02:20:02 |

**Prueba de independencia:** se construyó solo `red` (CodeBuild con `SERVICIOS=red COMPLETO=no`) y se
cambió solo el parámetro `Etiquetared`. Los otros cuatro conservaron su versión y su despliegue. El
código de `v5-red` es el mismo de `v4`: la prueba demuestra el mecanismo, no una función nueva.

**Resultados:**
- Paso a una imagen por servicio: 760 de 760 peticiones de salud correctas en unos 7 minutos.
- Pruebas de la API contra AWS con las imágenes nuevas: 39 aprobadas, 2 omitidas con motivo.
- Pruebas en un entorno local temporal con las mismas imágenes: 40 aprobadas, 1 omitida.
- Comunicación entre servicios: `evidencias` consulta a `trazabilidad` por HTTP (Cloud Map). Si no
  responde, devuelve 503 con un mensaje claro (ver `CP-13_monitoreo.txt`).
