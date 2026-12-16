# Despliegue de EcoRAEE Cloud en AWS

Infraestructura como código (CloudFormation) para correr los cinco microservicios en
**Amazon ECS Fargate**, con **RDS PostgreSQL Multi-AZ**, un **ALB** que reparte por ruta (hace de
API Gateway) y **CloudFront** como única puerta HTTPS. Región: `us-east-1`.

**Desplegado el 2026-12-14:** <https://d18beayjd8blua.cloudfront.net> (frontend) y
`https://d18beayjd8blua.cloudfront.net/api` (API). Pruebas y resultados en
[`evidence/nube/`](../evidence/nube/README.md).

```mermaid
flowchart LR
    U[Navegador] -->|HTTPS| CF[CloudFront]
    CF -->|"/ (OAC)"| S3F[(S3 frontend<br/>privado)]
    CF -->|"/api/* (quita /api)"| ALB[ALB<br/>subredes públicas]
    subgraph Privadas["Subredes privadas (2 zonas)"]
      ALB -->|/auth/*| A[auth]
      ALB -->|/dispositivos /lotes /transferencias /solicitudes /catalogos| T[trazabilidad]
      ALB -->|/evidencias, */evidencias| E[evidencias]
      ALB -->|/red/*| R[red]
      ALB -->|/indicadores/* /publico/*| I[indicadores]
      E -->|trazabilidad.ecoraee.local<br/>Cloud Map| T
      A & T & E & R & I --> DB[(RDS PostgreSQL 16<br/>Multi-AZ)]
    end
    E -->|rol IAM, URL prefirmada| S3E[(S3 evidencias<br/>privado)]
    Privadas -->|NAT| Internet
```

## Archivos

| Archivo | Qué crea |
|---|---|
| `base.yml` (pila `ecoraee-base`) | NAT Gateway y rutas de salida de las subredes privadas, repositorio ECR `ecoraee-db-init` (y `ecoraee-api`, la imagen única de las versiones v1 a v3), secretos en Secrets Manager (`ecoraee/base-datos`, `ecoraee/jwt`), RDS PostgreSQL 16 Multi-AZ cifrado y privado, proyecto CodeBuild `ecoraee-construccion` |
| `app.yml` (pila `ecoraee-app`) | Clúster ECS `ecoraee`, 5 servicios Fargate (uno por microservicio, mismo bloque con `Fn::ForEach`), Cloud Map `ecoraee.local`, ALB con reglas por ruta y `/salud/<servicio>`, escalado automático de trazabilidad (1–3 tareas, CPU 60 %), auth con 1 vCPU (bcrypt), CloudFront + OAC + función que quita `/api`, política del bucket del frontend, 4 alarmas (incluida `ecoraee-alb-sin-destinos`), tema SNS y tablero `EcoRAEE` |
| `registros.yml` (pila `ecoraee-registros`) | Un repositorio ECR por microservicio: `ecoraee/auth`, `ecoraee/trazabilidad`, `ecoraee/evidencias`, `ecoraee/red`, `ecoraee/indicadores` |
| `buildspec.yml` | CI/CD: construye la imagen de cada microservicio (`microservicios/*/Dockerfile`) y la de carga de la base, las sube a ECR, compila el frontend con `VITE_API_URL=/api`, lo publica en S3 e invalida CloudFront |
| `db-init/` | Imagen de una sola ejecución que carga `database/init/*.sql` en RDS (no repite si ya hay esquema) |

Recursos que ya existían y se reutilizan (creados a mano en la consola el 2026-11-24): VPC
`ecoraee-vpc` 10.20.0.0/16, 2 subredes públicas y 2 privadas, Internet Gateway, tablas de rutas,
endpoint de S3 (gateway), security groups `SG-ALB` → `SG-App` → `SG-RDS`, y los buckets
`ecoraee-frontend-*`, `ecoraee-evidencias-*` y `ecoraee-artefactos-*`.

## Seguridad

- Nada de llaves de acceso: las tareas usan **roles IAM** (`ecoraee-ecs-tarea` solo puede leer y
  escribir `evidencias/*` en su bucket; `ecoraee-ecs-ejecucion` solo lee los dos secretos).
- Contraseña de la base y clave JWT **generadas por AWS** en Secrets Manager; ECS las inyecta como
  variables al arrancar. No aparecen en el repositorio ni en las plantillas.
- RDS y los microservicios viven en **subredes privadas**; solo el ALB es público y solo CloudFront
  sirve HTTPS al usuario. Cadena de security groups: ALB → App (8000) → RDS (5432).
- Buckets privados, cifrados (SSE-S3) y solo por HTTPS. El frontend se lee con **OAC** desde CloudFront;
  las evidencias se entregan con **URL prefirmada** que caduca a los 5 minutos.
- Imágenes escaneadas al subirlas a ECR (`ScanOnPush`).

## Cómo se desplegó (orden)

1. Subir el código y las plantillas al bucket de artefactos (`codigo/ecoraee.zip`, `plantillas/*.yml`):
   ```bash
   git archive HEAD --format=zip -o ecoraee.zip
   aws s3 cp ecoraee.zip s3://ecoraee-artefactos-322126340195/codigo/ecoraee.zip
   aws s3 cp infrastructure/base.yml s3://ecoraee-artefactos-322126340195/plantillas/
   aws s3 cp infrastructure/app.yml  s3://ecoraee-artefactos-322126340195/plantillas/
   ```
2. Pila base (RDS Multi-AZ tarda ~20 min):
   ```bash
   aws cloudformation create-stack --stack-name ecoraee-base --capabilities CAPABILITY_NAMED_IAM \
     --template-url https://ecoraee-artefactos-322126340195.s3.us-east-1.amazonaws.com/plantillas/base.yml
   ```
   Y los registros de los microservicios (`--stack-name ecoraee-registros --capabilities
   CAPABILITY_AUTO_EXPAND`, plantilla `registros.yml`).
3. Construir imágenes y frontend: `aws codebuild start-build --project-name ecoraee-construccion`
4. Pila de la aplicación. Antes, borrar la política pública antigua del bucket del frontend
   (CloudFormation no sobrescribe una política existente; la nueva solo deja leer a CloudFront):
   `aws s3api delete-bucket-policy --bucket ecoraee-frontend-322126340195`
   ```bash
   aws cloudformation create-stack --stack-name ecoraee-app --capabilities CAPABILITY_NAMED_IAM CAPABILITY_AUTO_EXPAND \
     --disable-rollback --template-url https://ecoraee-artefactos-322126340195.s3.us-east-1.amazonaws.com/plantillas/app.yml
   ```
5. Cargar la base (una sola vez) y fijar la contraseña de los usuarios demo: tarea `ecoraee-db-init`
   y luego la tarea `ecoraee-auth` con el comando `python -m scripts.set_demo_passwords`
   (variable `DEMO_PASSWORD`), ambas con `aws ecs run-task` en las subredes privadas y `SG-App`.
6. Volver a correr CodeBuild con `DISTRIBUCION_ID` para invalidar la caché de CloudFront.

**Actualizar la aplicación** (CI/CD): subir el zip nuevo → `start-build` con `IMAGE_TAG` →
actualizar la pila `ecoraee-app` con la etiqueta nueva. Cada servicio tiene su parámetro
(`Etiquetaauth`, `Etiquetatrazabilidad`, `Etiquetaevidencias`, `Etiquetared`, `Etiquetaindicadores`):
para publicar **solo uno**, construir con `SERVICIOS=red COMPLETO=no` y cambiar solo `Etiquetared`. ECS
reemplaza las tareas sin cortar el servicio y, si las nuevas no pasan el chequeo de salud, vuelve
solo a la versión anterior (circuit breaker con rollback).

## Costos aproximados (us-east-1, prendido 24 h)

| Recurso | USD/día |
|---|---|
| 5 tareas Fargate (auth 1 vCPU / 2 GB; las otras 4 de 0,25 vCPU / 0,5 GB) | ~2,40 |
| RDS db.t4g.micro Multi-AZ + 20 GB gp3 | ~0,85 |
| NAT Gateway (1) + IP | ~1,20 |
| ALB + 2 IP públicas | ~0,80 |
| CloudFront, S3, ECR, Secrets Manager, CloudWatch, CodeBuild | ~0,20 |
| **Total** | **~5,40** |

## Apagar y volver a prender

- **Pausa barata** (conserva todo): actualizar `ecoraee-app` con `TareasPorServicio=0` y detener RDS
  (`aws rds stop-db-instance --db-instance-identifier ecoraee-bd`, AWS la vuelve a prender sola a los
  7 días). Siguen cobrando NAT, ALB y el disco de RDS.
- **Apagado total**: borrar `ecoraee-app` y después `ecoraee-base`. RDS deja un **snapshot final**
  (`DeletionPolicy: Snapshot`) para recuperar los datos; la VPC, los buckets y los security groups
  creados a mano no se tocan.
