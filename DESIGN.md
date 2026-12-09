---
name: EcoRAEE Cloud
description: Trazabilidad de residuos electrónicos, de equipo en equipo, desde el registro hasta el cierre.
colors:
  porcelana: "#f3f5f2"
  porcelana-2: "#e8ede9"
  tinta: "#0d2420"
  tinta-80: "#2b3f3a"
  tinta-60: "#4a5d58"
  verde: "#0f7a55"
  verde-hondo: "#0a5a3f"
  menta: "#7fd3a8"
  hoja: "#d4f2df"
  oro: "#e0b33a"
  oro-palido: "#fbf1d3"
  cobre: "#c8692f"
  cobre-claro: "#e08a52"
  cobre-hondo: "#96461a"
  blanco: "#ffffff"
typography:
  display:
    fontFamily: "Unbounded, Hanken Grotesk, system-ui, sans-serif"
    fontSize: "clamp(1.9rem, 5.4vw, 5.2rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  cifra:
    fontFamily: "Unbounded, Hanken Grotesk, system-ui, sans-serif"
    fontSize: "clamp(3.4rem, 7.4vw, 6rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Unbounded, Hanken Grotesk, system-ui, sans-serif"
    fontSize: "clamp(1.8rem, 4vw, 3.4rem)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Unbounded, Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1.34rem"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 600
    lineHeight: 1
rounded:
  etiqueta: "14px"
  campo: "18px"
  tarjeta: "32px"
  escena: "40px"
  cierre: "48px"
  capsula: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "28px"
  xl: "48px"
  gutter: "max(20px, 5vw)"
  seccion: "clamp(80px, 10vw, 148px)"
  contenedor: "1180px"
components:
  boton-primario:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.blanco}"
    typography: "{typography.label}"
    rounded: "{rounded.capsula}"
    padding: "0 24px"
    height: "54px"
  boton-primario-hover:
    backgroundColor: "{colors.verde-hondo}"
  boton-vidrio:
    textColor: "{colors.tinta}"
    rounded: "{rounded.capsula}"
    padding: "0 24px"
    height: "54px"
  boton-claro:
    backgroundColor: "{colors.blanco}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.capsula}"
    padding: "0 24px"
    height: "54px"
  boton-claro-hover:
    backgroundColor: "{colors.oro}"
  boton-chico:
    rounded: "{rounded.capsula}"
    padding: "0 18px"
    height: "44px"
  boton-redondo:
    rounded: "{rounded.capsula}"
    size: "52px"
  pestana-on:
    backgroundColor: "{colors.blanco}"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.capsula}"
    padding: "11px 18px"
  tarjeta:
    backgroundColor: "{colors.blanco}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.tarjeta}"
    padding: "28px"
  campo:
    textColor: "{colors.tinta}"
    rounded: "{rounded.campo}"
    padding: "0 18px"
    height: "54px"
  capsula-etapa:
    textColor: "{colors.tinta}"
    rounded: "{rounded.capsula}"
    padding: "11px 20px 11px 16px"
  regla-chip:
    backgroundColor: "{colors.oro-palido}"
    rounded: "{rounded.capsula}"
    padding: "8px 14px"
---

# Design System: EcoRAEE Cloud

## Overview

**Creative North Star: "El Anillo de Porcelana"**

La página es el ciclo mismo. Una banda paramétrica de nervaduras (costillas paralelas con torsión y ancho variable) dibuja un anillo neofuturista blanco sobre tierra porcelana, y cada etapa de la trazabilidad se posa sobre ella como una cápsula de vidrio líquido con su conteo real. La arquitectura es blanca, barrida y de radio total; el color no decora, sale de los materiales que se recuperan de un RAEE: verde máscara de placa, cobre y oro de contacto.

La densidad es generosa: titulares Unbounded anchos y pesados, mucho aire entre secciones, y cifras grandes y tabulares que siempre provienen de la base. El vidrio es un material escaso, reservado al cromo flotante y a lo que se manipula; el contenido (tarjetas de centros, nodos de la red, datos) descansa sobre blanco sólido. Los campos grandes de verde llevan fragmentos de la misma banda en blanco translúcido, de modo que el anillo reaparece como textura en toda la página y en el acceso.

El movimiento es de una sola vez y de salida exponencial: el anillo se traza y gira con el scroll, el titular sube línea a línea, cada gráfico se anima al activarse su diapositiva. En hover solo cambian color o fondo; al presionar, escala 0.96.

**Key Characteristics:**
- Tierra porcelana (#F3F5F2) con tinta verde-negra; nunca blanco puro como fondo de página.
- Banda paramétrica de nervaduras como firma: anillo en la portada, fragmentos (`Banda`) en fondos de sección y acceso.
- Vidrio líquido solo en navegación, controles, escenas de carrusel, cápsulas de etapa y formulario de acceso.
- Radio total (999px) para todo lo que se pulsa; radios amplios (32–48px) para superficies.
- Cifras en Unbounded con números tabulares, siempre de datos reales y etiquetados.

## Colors

Paleta de materiales recuperados: una tierra porcelana fría, una tinta verde casi negra y tres metales de placa electrónica con funciones fijas.

### Primary
- **Verde Máscara de Placa** (verde): campos grandes (sección de impacto, cierre), acento del titular, trazo del ciclo, flujo en la red, estado "en vivo". Plano, nunca en degradado.
- **Verde Hondo** (verde-hondo): hover del botón primario.

### Secondary
- **Cobre** (cobre): saturación y cuellos de botella (aristas saturadas, campo inválido, estado sin conexión). **Cobre Hondo** (cobre-hondo) es su variante legible para texto y para el tipo "disposición". **Cobre Claro** (cobre-claro) es la versión para gráficos sobre el campo verde.

### Tertiary
- **Oro de Contacto** (oro): resaltes puntuales: corte mínimo, medidor, viajero del anillo, selección de texto, hover del botón claro. **Oro Pálido** (oro-palido) es el fondo de todo lo que está "en corte" (etiquetas de arista, filas y cuellos de botella).

### Neutral
- **Porcelana** (porcelana): fondo de página. **Porcelana 2** (porcelana-2): banda alterna de la sección del ciclo.
- **Tinta** (tinta): texto principal, botón primario, pestaña de escenario activa. **Tinta 80** (tinta-80): texto de navegación y etiquetas. **Tinta 60** (tinta-60): bajadas y texto secundario.
- **Blanco** (blanco): superficies sólidas de contenido (tarjetas, nodos, datos) y texto sobre verde.
- **Menta** (menta) y **Hoja** (hoja): tonos claros para series de gráficos sobre el campo verde.
- Línea divisoria: tinta al 12 % (`rgba(13,36,32,0.12)`).

### Named Rules
**La Regla de los Metales.** En la interfaz cada metal tiene un solo significado: verde es flujo y vida útil, cobre es saturación o problema, oro es lo que hay que mirar (corte, meta; y el foco sobre campo verde, porque sobre porcelana el foco es verde). En los gráficos sobre el campo verde funcionan como serie categórica (menta, hoja, oro, cobre claro), pero cobre sigue marcando lo que se pierde o cae.

**La Regla del Campo Plano.** El verde ocupa campos completos y planos; la profundidad sobre él la da el vidrio ahumado y la banda en blanco translúcido, nunca un degradado de verdes.

## Typography

**Display Font:** Unbounded (con Hanken Grotesk, system-ui)
**Body Font:** Hanken Grotesk (con system-ui)

**Character:** Unbounded es ancho, geométrico y pesado: arquitectura neofuturista hecha letra. Hanken Grotesk es una grotesca tranquila que deja hablar a las cifras. Ambas se sirven localmente (woff2 en `/fonts/`).

### Hierarchy
- **Display** (800, clamp 1.9–5.2rem, 1.02, −0.035em): titular de la portada y del cierre (este a 5.4rem, −0.04em). Se compone por líneas que entran con máscara.
- **Cifra** (700, clamp 3.4–6rem, 1, −0.04em, tabular): la cifra protagonista de cada diapositiva y de la red; la unidad va en Hanken a 0.28–0.3em.
- **Headline** (700, clamp 1.8–3.4rem, 1.04): títulos de sección, máximo 15ch, alineados abajo junto a una bajada de 42ch.
- **Title** (600–700, 1.25–2.2rem según contexto, 1.1–1.18): títulos de tarjeta, diapositiva y paso del ciclo.
- **Body** (400, 1.0625rem, 1.55): texto corrido; bajadas en tinta-60 entre 42 y 58ch.
- **Label** (600, 0.88–0.95rem): pestañas, cápsulas, chips, etiquetas de formulario.

### Named Rules
**La Regla Tabular.** Todo número que cambia (conteos, porcentajes, kilos, capacidades) usa `font-variant-numeric: tabular-nums`, y los números grandes van en Unbounded.

**La Regla del Titular sin Antetítulo.** Los títulos se sostienen solos: no llevan etiquetas pequeñas en mayúsculas encima.

## Layout

Contenedor de 1180px centrado con margen lateral `max(20px, 5vw)`; secciones con relleno vertical `clamp(80px, 10vw, 148px)`. Cada sección abre con una cabeza en dos columnas flexibles: título a la izquierda, bajada alineada abajo a la derecha.

La portada es una sola columna de texto (máx. 860px) con el anillo absoluto que ocupa la mitad derecha (`min(60vw, 880px)`) y sangra por el borde, enmascarado hacia la izquierda. La red de flujo usa un panel fijo de 340px (pegajoso a 104px) junto al lienzo. Los carruseles son pistas con scroll-snap: escena a ancho completo o riel de tarjetas de `clamp(272px, 31%, 360px)`.

Responsive: a 1100px el paso del ciclo pierde su columna de conteo; a 960px desaparece la navegación de enlaces, el anillo se desplaza arriba a la derecha y las cápsulas pasan a una cuadrícula de vidrio de tres columnas bajo el titular, y diapositivas y red pasan a una columna (el lienzo de flujo se vuelve vertical); a 640px los botones del hero ocupan el ancho completo, la cuadrícula de etapas pasa a dos columnas y el riel muestra tarjetas al 82 %.

Ritmo de separación: 8 / 12 / 16 / 20 / 28 / 48px.

## Elevation & Depth

Sistema híbrido: tonal en el plano (porcelana, porcelana-2, campos verdes) y elevación por sombras difusas con desplazamiento vertical y difusión negativa, siempre en tinta translúcida, nunca duras. El vidrio añade una capa propia: desenfoque y saturación del fondo, brillo interior superior y un borde especular con luz en esquinas opuestas.

### Shadow Vocabulary
- **Reposo de tarjeta** (`0 1px 0 rgba(13,36,32,.05), 0 18px 40px -26px rgba(13,36,32,.45)`): tarjetas de centros, nodos y datos de la red (variantes más cortas en nodos y datos).
- **Vidrio claro** (`inset 0 1px 0 rgba(255,255,255,.95), inset 0 -12px 24px -14px rgba(255,255,255,.5), 0 14px 34px -14px rgba(13,36,32,.3), 0 2px 6px -1px rgba(13,36,32,.08)`): nav, cápsulas, controles, formulario.
- **Vidrio ahumado** (`inset 0 1px 0 rgba(255,255,255,.4), inset 0 -20px 40px -30px rgba(255,255,255,.25), 0 30px 70px -30px rgba(0,20,12,.6)`): escenas del carrusel de impacto sobre el campo verde.
- **Botón primario** (`0 12px 26px -12px rgba(13,36,32,.7), inset 0 1px 0 rgba(255,255,255,.16)`).

### Named Rules
**La Regla del Vidrio Escaso.** El vidrio es para el cromo flotante y lo que se manipula: navegación, botones secundarios y de carrusel, selector de escenarios, escenas del carrusel, cápsulas de etapa y formulario de acceso. Las tarjetas de contenido, nodos y datos son blanco sólido.

**La Regla de la Transparencia Reducida.** Con `prefers-reduced-transparency`, el vidrio claro pasa a blanco sólido y el ahumado a `#0d4a35`, sin desenfoque.

## Shapes

Radio total (999px) para todo lo que se pulsa o etiqueta: botones, pestañas, cápsulas, chips, pistas de barras. Las superficies usan radios amplios y escalonados por tamaño: 14px en filas y etiquetas, 18px en campos y nodos, 26px en el selector, 32px en tarjetas, 40px en escenas y formulario, 48px en el bloque de cierre. Los círculos aparecen en los números del ciclo y los botones redondos. Los bordes se dibujan con sombra interior de 1px, no con `border`. La forma recurrente es la nervadura: trazos curvos paralelos de 2.4–2.6px con extremos redondos.

## Components

### Buttons
Cápsulas táctiles y seguras.
- **Shape:** radio total, alto 54px (44px en la variante chica, 46px en "volver").
- **Primario:** tinta sobre texto blanco, Hanken 600 a 1rem, ícono de trazo a la derecha. Hover a verde hondo.
- **Vidrio:** texto tinta sobre vidrio claro; hover aclara el fondo a blanco 85 %.
- **Claro:** blanco sobre el campo verde (cierre); hover a oro.
- **Redondo:** 52px de vidrio para anterior/siguiente; deshabilitado al 32 % de opacidad.
- **Estados:** al presionar escala 0.96 (0.18s, ease exponencial); deshabilitado al 60 % con cursor de progreso.

### Chips
- **Pestañas de carrusel:** cápsulas con contorno interior blanco 28 % sobre verde; la activa es blanca con texto tinta y sombra.
- **Regla (RN-0X):** cápsula de oro pálido con texto oro oscuro y contorno oro; nombra la regla de negocio que protege cada paso.
- **Tipo de centro:** cápsula con el color del tipo al 10 % mezclado con blanco, ícono y texto en el color del tipo.
- **Roles:** cápsulas blancas al 12 % sobre el campo verde del cierre.

### Cards / Containers
- **Tarjeta de centro:** blanco sólido, radio 32px, relleno 28px, alto mínimo 330px. Título, rol, y al pie la capacidad en Unbounded con una banda de capacidad (pista de 10px del color del tipo al 12 %, relleno del color del tipo). Sin antetítulo.
- **Escena de impacto:** vidrio ahumado, radio 40px, dos columnas (texto con cifra protagonista / gráfico).
- **Cierre:** bloque verde plano de radio 48px con margen propio respecto al borde de la página.

### Inputs / Fields
- **Style:** alto 54px, radio 18px, fondo blanco 82 %, contorno interior de tinta al 18 % (32 % en hover).
- **Focus:** fondo blanco, contorno interior verde de 2px y halo verde al 16 % de 4px.
- **Error:** contorno interior cobre de 2px; mensaje en caja de cobre al 14 % con texto cobre oscuro.

### Navigation
Barra flotante de vidrio en cápsula, fija a 14px del borde superior, ancho `min(1180px, 100% − 24px)`. Marca (logo de anillo abierto en verde, cobre y oro + "EcoRAEE" en Unbounded y "Cloud" en verde regular), enlaces en cápsula con hover de tinta al 7 %, y botón primario chico "Ingresar". Bajo 960px los enlaces se ocultan.

### Anillo de Etapas (firma)
Banda paramétrica de 144 nervaduras (cada 2.5°) con ancho y torsión sinusoidales, coloreada a lo largo del ciclo verde → oro → cobre → verde, entre dos órbitas punteadas y un viajero de oro que gira en 26s. Las seis cápsulas de vidrio se posan sobre la banda con su conteo en vivo. Se traza al cargar y gira 48° con el scroll. Su fragmento (`Banda`) en blanco a ~32 % de opacidad texturiza el campo verde, y a color completo el fondo del acceso.

### Gráficos
Waffle de 100 celdas, medidor de arco con pista de 20px, columnas y barras con radios totales; sobre el verde usan menta, hoja, oro y cobre claro. Cada gráfico se anima una vez al activarse su diapositiva (ease exponencial, 0.7–1.8s, escalonado).

## Do's and Don'ts

### Do:
- **Do** usar porcelana como fondo de página y blanco sólido para las superficies de contenido.
- **Do** reservar el vidrio para navegación, controles, escenas de carrusel, cápsulas de etapa y el formulario de acceso.
- **Do** mantener el verde de los campos plano y dar profundidad con vidrio ahumado y fragmentos de la banda en blanco translúcido.
- **Do** usar cobre para saturación o problema y oro para resaltes (corte mínimo, meta, foco); en gráficos ambos pueden ser series.
- **Do** mostrar cifras en Unbounded con números tabulares, y etiquetar su origen (en vivo o instantánea de la base demo).
- **Do** animar con ease exponencial de salida (`cubic-bezier(0.16, 1, 0.3, 1)` / `expo.out`), una sola vez, y respetar `prefers-reduced-motion` y `prefers-reduced-transparency`.
- **Do** usar íconos SVG propios de un solo trazo (1.75) en `currentColor`.

### Don't:
- **Don't** poner vidrio sobre tarjetas de contenido, nodos o tablas de datos.
- **Don't** pintar los campos verdes con degradados ni añadir brillos de color al fondo; el único degradado de fondo es el halo blanco tras el anillo (los degradados translúcidos son propios del vidrio).
- **Don't** colocar antetítulos (etiquetas pequeñas en mayúsculas) sobre los títulos.
- **Don't** usar sombras duras sin desenfoque; las sombras son difusas, con desplazamiento vertical y difusión negativa.
- **Don't** animar en hover más que color o fondo, ni repetir animaciones de entrada.
- **Don't** mostrar cifras inventadas: todo número sale de la base demo.
