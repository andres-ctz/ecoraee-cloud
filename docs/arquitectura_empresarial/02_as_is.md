# 2. Arquitectura actual (AS-IS) y evaluación de problemas

**Requisitos:** RF-AE-02 y RF-AE-03.

> **Borrador de trabajo.** Describe la situación de partida que plantea el proyecto (sección 7.1
> del PDF: "proceso fragmentado, con registros independientes, trazabilidad parcial y baja
> visibilidad de capacidades"). Contrastarlo con el AS-IS del parcial 1.

## 2.1 Descripción

Antes de EcoRAEE, cada actor de la red gestiona su parte por separado:

| Actor | Cómo registra hoy | Qué se pierde |
|---|---|---|
| Generador | correo al área de activos y una hoja de cálculo de bajas | el equipo deja de existir para la institución en cuanto sale |
| Acopio | cuaderno o planilla de recepción por lote, sin identificar cada equipo | qué equipo entró, en qué condición y de quién |
| Técnico | criterio personal, anotado en papel o en la planilla del taller | por qué se clasificó así y quién lo decidió |
| Coordinación | mensajes y llamadas para mover equipos | cuánto se movió por cada ruta y si cabía |
| Reciclaje y disposición | guías de remisión en papel | relación entre el kilogramo tratado y el equipo de origen |
| Beneficiaria | acta de donación general | qué equipo recibió y si funciona |

## 2.2 Proceso AS-IS (BPMN)

Diagrama en notación de flujo con carriles. Los rombos son compuertas exclusivas y las líneas
punteadas son mensajes informales (correo, llamada, papel).

```mermaid
flowchart LR
  subgraph GEN[Generador]
    g1((Inicio: equipos en desuso)) --> g2[Llenar hoja de bajas]
    g2 --> g3[Enviar correo pidiendo retiro]
  end
  subgraph ACO[Centro de acopio]
    a1[Recibir lote sin identificar equipos] --> a2[Anotar en cuaderno]
  end
  subgraph TEC[Técnico]
    t1[Revisar equipos cuando hay tiempo] --> t2{¿Sirve?}
    t2 -- sí --> t3[Apartar para reparar]
    t2 -- no --> t4[Apartar para reciclaje]
  end
  subgraph COO[Coordinación]
    c1[Llamar al taller o a la planta] --> c2[Coordinar transporte]
  end
  subgraph DST[Taller / Planta / Disposición / Beneficiaria]
    d1[Recibir con guía en papel] --> d2((Fin: sin confirmación de destino))
  end
  g3 -.correo.-> a1
  a2 -.aviso verbal.-> t1
  t3 -.llamada.-> c1
  t4 -.llamada.-> c1
  c2 -.guía en papel.-> d1
```

## 2.3 Problemas identificados

| # | Problema | Causa en el AS-IS | Impacto | Capacidad afectada |
|---|---|---|---|---|
| PR1 | **Trazabilidad parcial**: no se puede seguir un equipo de principio a fin | no hay un identificador por equipo; cada actor tiene su registro | no se puede demostrar el destino final (riesgo normativo) | Trazabilidad y cierre |
| PR2 | **Registros duplicados e inconsistentes** | cada actor transcribe los mismos datos | errores, conteos que no cuadran entre centros | Inventario |
| PR3 | **Decisiones técnicas sin respaldo** | la clasificación no se registra ni se asocia a un técnico | equipos útiles reciclados o equipos inservibles donados | Evaluación técnica |
| PR4 | **Capacidad invisible** | nadie conoce la capacidad de cada ruta ni la total | se satura el taller; se invierte donde no hace falta | Planificación de capacidad |
| PR5 | **Evidencias dispersas** | fotos en teléfonos, actas en papel | no hay prueba; posible exposición de datos | Gestión de evidencias |
| PR6 | **Sin control de acceso** | archivos compartidos sin roles | cualquiera modifica o ve todo | Identidades y accesos |
| PR7 | **Sin indicadores** | no hay datos consolidados | la dirección no puede gestionar ni rendir cuentas | Indicadores |
| PR8 | **Transferencias no atómicas** | el registro de salida y el de llegada se hacen por separado | equipos "en dos lugares" o "en ninguno" | Logística |
| PR9 | **Datos en equipos donados** | no hay borrado verificado | riesgo de privacidad para terceros | Asignación a beneficiarias |

## 2.4 Arquitectura AS-IS por dominio

| Dominio | Situación |
|---|---|
| Negocio | procesos informales, sin dueño de punta a punta ni reglas escritas |
| Datos | hojas de cálculo y papel; sin modelo común ni identificadores; sin respaldo |
| Aplicaciones | ofimática y correo; ninguna aplicación del dominio |
| Tecnología | equipos personales y una unidad compartida; sin seguridad ni monitoreo |
