# Rendimiento de la API (RNF-01)
Fecha: 2026-12-09 17:14 UTC · API: http://localhost:8011 · Linux x86_64 · Python 3.15.2
Carga: 50 peticiones secuenciales por operación, luego 10 clientes concurrentes × 50 peticiones
Objetivo: p95 < 500 ms y 0 % de errores

## Modo secuencial

| Operación | n | p50 (ms) | p95 (ms) | máx (ms) | errores | cumple |
|---|---:|---:|---:|---:|---:|:-:|
| Iniciar sesión | 50 | 192.0 | 193.8 | 194.5 | 0 (0%) | sí |
| Listar dispositivos | 50 | 3.2 | 11.9 | 15.2 | 0 (0%) | sí |
| Trazabilidad de un equipo | 50 | 2.2 | 4.1 | 4.6 | 0 (0%) | sí |
| Listar lotes | 50 | 2.2 | 2.6 | 3.2 | 0 (0%) | sí |
| Indicadores (resumen) | 50 | 1.7 | 2.2 | 3.1 | 0 (0%) | sí |
| Indicadores (detalle) | 50 | 3.1 | 5.3 | 7.2 | 0 (0%) | sí |
| Resumen público | 50 | 2.8 | 4.2 | 9.8 | 0 (0%) | sí |
| Flujo máximo (escenario 1) | 10 | 5.8 | 23.6 | 35.8 | 0 (0%) | sí |

## Modo 10 concurrentes

| Operación | n | p50 (ms) | p95 (ms) | máx (ms) | errores | cumple |
|---|---:|---:|---:|---:|---:|:-:|
| Iniciar sesión | 50 | 208.8 | 234.3 | 266.5 | 0 (0%) | sí |
| Listar dispositivos | 50 | 27.4 | 39.8 | 41.3 | 0 (0%) | sí |
| Trazabilidad de un equipo | 50 | 15.9 | 20.9 | 23.1 | 0 (0%) | sí |
| Listar lotes | 50 | 15.9 | 22.1 | 23.9 | 0 (0%) | sí |
| Indicadores (resumen) | 50 | 13.1 | 17.7 | 18.4 | 0 (0%) | sí |
| Indicadores (detalle) | 50 | 21.5 | 25.7 | 30.5 | 0 (0%) | sí |
| Resumen público | 50 | 18.1 | 22.3 | 24.4 | 0 (0%) | sí |
| Flujo máximo (escenario 1) | 10 | 26.0 | 27.3 | 27.6 | 0 (0%) | sí |

Resultado: todas las operaciones cumplen el objetivo
