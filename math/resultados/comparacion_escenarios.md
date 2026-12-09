# Comparación de escenarios (generado por `math/comparar_escenarios.py`)

| Escenario | Flujo máximo (kg/mes) | Variación vs. base | Capacidad del corte mínimo | Aristas saturadas |
|---|---:|---:|---:|---:|
| Escenario base | 105 | +0.0 % | 105 | 5 de 8 |
| Escenario ampliado | 150 | +42.9 % | 150 | 6 de 8 |
| Falla del taller | 45 | -57.1 % | 45 | 2 de 4 |

## Escenario base

| Arista | Flujo / capacidad | Uso | Saturada | En corte mínimo |
|---|---:|---:|:-:|:-:|
| Acopio Campus Norte → Taller de Reacondicionamiento | 40 / 40 | 100 % | sí |  |
| Acopio Campus Norte → Planta de Reciclaje Verde Andino | 25 / 60 | 42 % |  |  |
| Acopio Campus Sur → Taller de Reacondicionamiento | 20 / 30 | 67 % |  |  |
| Acopio Campus Sur → Planta de Reciclaje Verde Andino | 0 / 50 | 0 % |  |  |
| Acopio Campus Sur → Disposición Controlada Demo | 20 / 20 | 100 % | sí | sí |
| Taller de Reacondicionamiento → Fundación Tecnología para Todos | 35 / 35 | 100 % | sí | sí |
| Taller de Reacondicionamiento → Escuela Rural Los Pinos | 25 / 25 | 100 % | sí | sí |
| Planta de Reciclaje Verde Andino → Disposición Controlada Demo | 25 / 25 | 100 % | sí | sí |

Corte mínimo: Acopio Campus Sur → Disposición Controlada Demo, Taller de Reacondicionamiento → Fundación Tecnología para Todos, Taller de Reacondicionamiento → Escuela Rural Los Pinos, Planta de Reciclaje Verde Andino → Disposición Controlada Demo (capacidad 105 = flujo máximo 105).

## Escenario ampliado

| Arista | Flujo / capacidad | Uso | Saturada | En corte mínimo |
|---|---:|---:|:-:|:-:|
| Acopio Campus Norte → Taller de Reacondicionamiento | 40 / 40 | 100 % | sí | sí |
| Acopio Campus Norte → Planta de Reciclaje Verde Andino | 60 / 60 | 100 % | sí |  |
| Acopio Campus Sur → Taller de Reacondicionamiento | 30 / 30 | 100 % | sí | sí |
| Acopio Campus Sur → Planta de Reciclaje Verde Andino | 0 / 50 | 0 % |  |  |
| Acopio Campus Sur → Disposición Controlada Demo | 20 / 20 | 100 % | sí | sí |
| Taller de Reacondicionamiento → Fundación Tecnología para Todos | 50 / 50 | 100 % | sí |  |
| Taller de Reacondicionamiento → Escuela Rural Los Pinos | 20 / 40 | 50 % |  |  |
| Planta de Reciclaje Verde Andino → Disposición Controlada Demo | 60 / 60 | 100 % | sí | sí |

Corte mínimo: Acopio Campus Norte → Taller de Reacondicionamiento, Acopio Campus Sur → Taller de Reacondicionamiento, Acopio Campus Sur → Disposición Controlada Demo, Planta de Reciclaje Verde Andino → Disposición Controlada Demo (capacidad 150 = flujo máximo 150).

## Falla del taller

| Arista | Flujo / capacidad | Uso | Saturada | En corte mínimo |
|---|---:|---:|:-:|:-:|
| Acopio Campus Norte → Planta de Reciclaje Verde Andino | 25 / 60 | 42 % |  |  |
| Acopio Campus Sur → Planta de Reciclaje Verde Andino | 0 / 50 | 0 % |  |  |
| Acopio Campus Sur → Disposición Controlada Demo | 20 / 20 | 100 % | sí | sí |
| Planta de Reciclaje Verde Andino → Disposición Controlada Demo | 25 / 25 | 100 % | sí | sí |

Corte mínimo: Acopio Campus Sur → Disposición Controlada Demo, Planta de Reciclaje Verde Andino → Disposición Controlada Demo (capacidad 45 = flujo máximo 45).
