# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Visitante de la página principal:** jurado del Proyecto Integrador (UIDE) y público general. Debe entender en segundos qué es EcoRAEE, cómo funciona el ciclo de trazabilidad y qué impacto tiene la red, y luego entrar al sistema.
- **Usuarios del sistema (después del login):** generador, operador de centro, técnico evaluador, coordinador logístico, reacondicionador/reciclador, entidad beneficiaria, administrador y comité de arquitectura. Cada rol ve solo sus vistas; el backend valida todo.

## Product Purpose

EcoRAEE Cloud es la plataforma de una **red ficticia de economía circular** (escenario demo) que coordina generadores de residuos electrónicos, centros de acopio, talleres de reacondicionamiento, plantas de reciclaje, disposición controlada y entidades beneficiarias. Registra cada dispositivo o lote, conserva su historial de estados y evidencias, controla transferencias entre centros y analiza la capacidad de la red con flujo máximo / corte mínimo. Éxito: un ciclo de trazabilidad completo y verificable desde el registro hasta el cierre con destino final confirmado.

## Positioning

Trazabilidad dispositivo por dispositivo con reglas de negocio aplicadas en la propia base de datos (RN-01..RN-08) y un modelo matemático de red (Edmonds-Karp) alimentado por los datos reales del sistema, que señala los cuellos de botella de la red.

## Operating Context

- Proyecto académico (quinto semestre, UIDE): se presenta en una defensa con demo en vivo.
- Ciclo: registro → recolección/recepción → evaluación técnica (reutilizable, reparable, reciclable, no recuperable) → tratamiento (reacondicionamiento, reciclaje, disposición) → transferencia → cierre con evidencia.
- Despliegue objetivo en AWS (frontend en S3, API en EC2/ECS, RDS).

## Capabilities and Constraints

- Frontend React 19 + Vite; API FastAPI + PostgreSQL. Código, textos y commits en español.
- Las cifras de la página principal salen **en vivo** de la API mediante un endpoint público solo de agregados (sin datos personales), con respaldo si la API no responde.
- Solo datos sintéticos: organizaciones "(demo)" y usuarios `@demo.local`. Nunca datos personales reales.
- Sin dependencias nuevas salvo necesidad real.

## Brand Commitments

- Nombre: **EcoRAEE Cloud**.
- Dirección visual fijada por el usuario: **neofuturismo + liquid glass**; página principal con carruseles, tarjetas y gráficos animados de porcentajes.

## Evidence on Hand

- Datos demo en la base (`database/init/04_datos_demo.sql`, `05_escenarios.sql`): centros, dispositivos, lotes y tres escenarios de red.
- Indicadores calculados por `/indicadores/resumen` y `/indicadores/detalle`.
- No existen testimonios, clientes, premios ni cifras de impacto reales: no inventarlos; toda cifra mostrada proviene de la base demo y se etiqueta como tal.

## Product Principles

1. Cada cifra mostrada es verificable en el sistema.
2. La trazabilidad es la promesa central: todo se explica como un ciclo con inicio y cierre.
3. Privacidad por diseño: solo agregados en lo público, mínimo privilegio en lo privado.
4. Claridad para cualquier visitante: el ciclo y el impacto se entienden sin conocer el dominio.

## Accessibility & Inclusion

RNF-07 del proyecto: interfaces comprensibles, mensajes de error claros y consideración de conectividad y alfabetización digital. Respetar `prefers-reduced-motion` en todas las animaciones.
