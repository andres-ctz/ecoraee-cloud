# 1. Contexto, actores e intereses (RF-IN-01)

> **Borrador de trabajo.** El equipo debe revisarlo, completarlo con su propio análisis y
> contrastarlo con el diagnóstico social entregado en los parciales 1 y 2.

## 1.1 Contexto

Los residuos de aparatos eléctricos y electrónicos (RAEE) son uno de los flujos de residuos que
más crece en el mundo. El *Global E-waste Monitor 2024* (UNITAR/UIT) estima 62 millones de
toneladas generadas en 2022, de las cuales solo el 22,3 % se recolectó y recicló de forma
documentada. Lo demás termina en la basura común, almacenado en casas y oficinas o en cadenas
informales donde se recuperan metales sin protección para las personas ni para el ambiente.

El escenario del proyecto es una **red ficticia** formada por un campus universitario (el
generador), dos centros de acopio, un taller de reacondicionamiento, una planta de reciclaje, un
sitio de disposición controlada y dos entidades beneficiarias: una fundación y una escuela rural.
El problema no es solo técnico. Quién decide qué equipo se repara, quién recibe los equipos
reacondicionados, quién ve los datos y quién carga con los residuos que no se recuperan son
**decisiones con efectos sociales**.

## 1.2 Mapa de actores

| Actor | Rol en la red | Intereses | Poder sobre el sistema | Visibilidad |
|---|---|---|---|---|
| Universidad (generador) | entrega equipos, financia | cumplir la normativa, imagen institucional, vaciar bodegas | **alto**: decide qué entrega y cuándo | visible |
| Operadores de acopio | reciben y almacenan | carga de trabajo manejable, espacio | medio | visible |
| Técnicos evaluadores | clasifican | criterios claros, herramientas | **alto** sobre el destino de cada equipo (RN-02) | visible |
| Coordinación logística | transfiere y cierra | cumplir capacidades, costos | alto | visible |
| Taller de reacondicionamiento | repara | volumen estable, repuestos | medio; es el **cuello de botella** de la red (ver el análisis de flujo) | visible |
| Planta de reciclaje y sitio de disposición | tratan el residuo | volumen, pago por tratamiento | medio | poco visible |
| Fundación y escuela rural (beneficiarias) | reciben equipos | equipos útiles, soporte, conectividad | **bajo**: reciben lo que la red decide | visible pero sin voz |
| Comité de arquitectura | gobierna el sistema | riesgo, cumplimiento | alto | visible |
| **Recicladores de base** (informales) | hoy recuperan RAEE de la basura | ingresos, reconocimiento, seguridad | **muy bajo** | **no visible** |
| **Comunidades cercanas a disposición/reciclaje** | reciben el impacto ambiental | aire, agua y suelo sanos | muy bajo | **no visible** |
| **Personas cuyos datos siguen en los equipos** (exusuarios) | sus discos viajan con el equipo | privacidad | nulo | **no visible** |
| **Estudiantes y docentes de la escuela rural** | usuarios finales del equipo donado | aprender, conectarse | nulo en el diseño | **no visible** |
| Proveedor de nube (AWS) | aloja la plataforma | contratos | alto (dependencia tecnológica) | poco visible |
| Autoridad ambiental | regula | cumplimiento y reportes | alto | poco visible |

## 1.3 Matriz poder–interés

```mermaid
quadrantChart
  title Poder e interés de los actores
  x-axis Bajo interés --> Alto interés
  y-axis Bajo poder --> Alto poder
  quadrant-1 Gestionar de cerca
  quadrant-2 Mantener satisfechos
  quadrant-3 Monitorear
  quadrant-4 Mantener informados
  Universidad: [0.70, 0.85]
  Técnicos: [0.60, 0.70]
  Coordinación: [0.75, 0.72]
  Comité: [0.55, 0.80]
  AWS: [0.20, 0.75]
  Autoridad ambiental: [0.35, 0.78]
  Taller: [0.80, 0.45]
  Beneficiarias: [0.90, 0.20]
  Recicladores de base: [0.85, 0.08]
  Comunidades: [0.80, 0.12]
  Exusuarios: [0.60, 0.05]
```

## 1.4 Asimetrías de poder

1. **Quien decide no es quien recibe.** Los técnicos y la coordinación deciden qué equipo va a
   una escuela. La escuela no participa en definir qué necesita: RAM mínima, software,
   accesibilidad.
2. **Quien sabe no es quien carga el impacto.** La plataforma muestra kilogramos y flujos, pero el
   residuo no recuperable termina cerca de comunidades que no aparecen en ningún tablero.
3. **Formal contra informal.** Un sistema formal de trazabilidad puede **desplazar** a los
   recicladores de base, que hoy viven de ese flujo, si no los incorpora como actores.
4. **Datos de terceros.** Un equipo donado puede contener datos personales de su usuario
   anterior, que nunca consintió que el equipo cambiara de manos.
5. **Dependencia del proveedor.** Toda la trazabilidad vive en una nube comercial; si el
   presupuesto académico se termina, se pierde el historial.

## 1.5 Grupos en riesgo de exclusión

| Grupo | Cómo podría quedar excluido | Respuesta en el diseño |
|---|---|---|
| Generadores sin transporte | la recolección supone que el generador puede llevar el lote | la solicitud admite dos modalidades: **RECOLECCIÓN** (el centro recoge) o **ENTREGA** (RN-09) |
| Personas con baja alfabetización digital | interfaces técnicas | lenguaje llano, estados con nombre e ícono, mensajes de error que explican la regla (RNF-07) |
| Zonas con mala conectividad | páginas pesadas | interfaz liviana (≈150 KB de JS y CSS comprimidos), animaciones opcionales con `prefers-reduced-motion` |
| Recicladores de base | no tienen cuenta ni rol | propuesta de rol "gestor comunitario" (ver la intervención) |
| Beneficiarias | no opinan sobre lo que reciben | propuesta de registro de necesidades y retroalimentación (ver la intervención) |
