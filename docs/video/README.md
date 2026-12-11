# Video de presentación de EcoRAEE Cloud

Video de 78 s (1920×1080, 30 fps) que presenta la empresa y su sistema. Es una pieza de
presentación: **no reemplaza** el video de demostración del sistema en vivo que pide el documento
del Proyecto Integrador (sección 9.6).

| Tiempo | Escena | Mensaje |
|---|---|---|
| 0–7 s | Marca | EcoRAEE Cloud: cada equipo electrónico, con historia y destino |
| 7–16 s | Problema | ¿De dónde vino? ¿Quién lo tiene? ¿Cómo terminó? |
| 16–27 s | La empresa | la red de economía circular: generadores, acopios, taller, reciclaje, disposición y beneficiarias |
| 27–38 s | Ciclo | registro → recolección → evaluación → tratamiento → transferencia → cierre, con sus reglas |
| 38–53 s | Plataforma | capturas reales: trazabilidad, indicadores y solicitudes en el teléfono |
| 53–63 s | Análisis de red | flujo máximo 105 kg/mes; escenarios 150 y 45; el taller es el cuello de botella |
| 63–71 s | Confianza | 9 reglas en la base, 8 roles, 100 % de pruebas aprobadas, p95 < 250 ms |
| 71–78 s | Cierre | marca y créditos |

Todas las cifras salen del proyecto (`math/resultados/comparacion_escenarios.md`,
`evidence/integracion/`) y se rotulan como datos de demostración.

## Archivos

- `ecoraee_video.html`: la composición. Una sola línea de tiempo GSAP en pausa; abrirla con
  `?play` al final de la URL para verla en el navegador.
- `render.mjs`: la captura cuadro a cuadro con Playwright y la codificación con ffmpeg (H.264 con libx264 o libopenh264,
  música ambiental generada, sin archivos externos).

## Regenerar

Requisitos: Node 20+, Chromium de Playwright, ffmpeg y `npm install` en `frontend/` (para GSAP).

```bash
node docs/video/render.mjs                        # -> docs/video/salida/ecoraee_cloud.mp4
node docs/video/render.mjs --fotos 3,23,46        # fotogramas sueltos para revisar
node docs/video/render.mjs --sin-musica
# si playwright-core no está instalado en el proyecto:
PLAYWRIGHT_CORE=/ruta/a/playwright-core node docs/video/render.mjs
```

Dirección de movimiento: personalidad *premium* (entradas `expo.out`, salidas `power2.in`, capa
ambiental `sine.inOut`), colores y tipografías de `DESIGN.md`.
