# CP-12 · Infraestructura como código (2026-12-14)

Todo lo que corre la aplicación se creó con CloudFormation desde `infrastructure/`, sin pasos manuales
en la consola:

| Pila | Plantilla | Recursos | Estado |
|---|---|---:|---|
| `ecoraee-base` | `infrastructure/base.yml` | 13 | `CREATE_COMPLETE` |
| `ecoraee-app` | `infrastructure/app.yml` (`Fn::ForEach` para los 5 microservicios) | 53 | `UPDATE_COMPLETE` |

**ecoraee-base:** IP elástica + NAT Gateway, 2 rutas de salida, 2 repositorios ECR, 2 secretos de
Secrets Manager, grupo de subredes de RDS, RDS PostgreSQL 16.13 Multi-AZ (`db.t4g.micro`, cifrada, no
pública), grupo de logs, rol y proyecto de CodeBuild.

**ecoraee-app:** clúster ECS, 6 definiciones de tarea (5 servicios + carga de la base), 5 servicios
Fargate, espacio de nombres Cloud Map `ecoraee.local` con 5 servicios, 2 roles IAM, 1 regla de entrada
entre servicios, ALB + oyente + 12 reglas por ruta + 5 grupos de destinos, objetivo y política de
escalado (trazabilidad 1–3 tareas), CloudFront + OAC + función, política del bucket del frontend,
tema SNS, 4 alarmas y el tablero `EcoRAEE`.

La base se cargó con la tarea `ecoraee-db-init` (los 9 scripts de `database/init/`, sin cambios):

```
-> 01_ddl.sql ... -> 09_solicitudes.sql
Base inicializada: 11 usuarios, 15 dispositivos.
```

La contraseña de los usuarios demo se fijó con la tarea `ecoraee-trazabilidad` y el comando
`python -m scripts.set_demo_passwords` ("Contraseña actualizada en 11 usuarios demo").

## Ciclo de CI/CD ejecutado

| Versión | Qué cambió | CodeBuild | Despliegue en ECS |
|---|---|---|---|
| `v1-56b7b08` | primera publicación | 1 min 30 s | creación de la pila |
| `v2-d3fff04` | ícono del sitio, pruebas válidas en la nube | correcto + invalidación de CloudFront | 187 de 188 peticiones correctas durante el cambio; el ALB registró 0 errores 5xx (la única falla fue un corte de red del cliente) |
| `v3-9d0a522` | parches de seguridad de Debian en la imagen | correcto; hallazgos de ECR de 30 a 7 | 195 de 195 peticiones correctas durante el cambio |

Cada despliegue reemplaza las tareas de una en una (mínimo 100 % sanas) con *circuit breaker* y
vuelta atrás automática si las tareas nuevas no pasan el chequeo de salud.

## Limitaciones y lo aprendido

- La VPC, las subredes, el Internet Gateway, los security groups, el endpoint de S3 y los buckets se
  habían creado a mano en la consola el 2026-11-24; las plantillas los **reutilizan por parámetro** en
  lugar de recrearlos. Recrear todo desde una cuenta vacía requeriría una tercera plantilla de red.
- El primer intento de `ecoraee-app` se revirtió solo: CloudFormation no sobrescribe una política de
  bucket existente (la política pública vieja del frontend). Se borró esa política y la pila se creó
  de nuevo; el paso quedó documentado en `infrastructure/README.md`.
- Con `AWS::LanguageExtensions`, actualizar con "usar la plantilla anterior" no aplica parámetros
  nuevos (la plantilla guardada ya está procesada): hay que volver a pasar `TemplateURL`.
- Hallazgos de seguridad restantes en la imagen de la API (ECR, escaneo básico): 5 altos y 2 medios en
  paquetes de Debian sin corrección publicada (perl, util-linux, dpkg). La imagen de carga de la base no
  tiene hallazgos.
