# EcoRAEE Cloud: formalización matemática y modelo de red

**Asignatura:** Estructuras Matemáticas Discretas. Requisitos RF-MD-01 a RF-MD-05.

Cada definición de este documento corresponde a algo implementado y probado en el repositorio.
Las reglas se aplican en la base de datos (`database/init/03_funciones.sql`, `06_reglas.sql`,
`09_solicitudes.sql`). El modelo de red vive en las tablas `centro`, `escenario_red` y `arista_red`.
El algoritmo está en `math/flujo_maximo.py`.

---

## 1. Conjuntos (RF-MD-02)

Los conjuntos finitos del dominio salen de los catálogos de la base:

| Símbolo | Conjunto | Elementos | Cardinal |
|---|---|---|---:|
| **R** | Roles | GENERADOR, OPERADOR_CENTRO, TECNICO_EVALUADOR, COORDINADOR_LOGISTICO, REACONDICIONADOR, ENTIDAD_BENEFICIARIA, ADMINISTRADOR, COMITE_ARQUITECTURA | 8 |
| **E** | Estados del ciclo | REGISTRADO, RECOLECTADO, EVALUADO, REACONDICIONAMIENTO, ASIGNADO, RECICLAJE, VALORIZADO, DISPOSICION, CERRADO | 9 |
| **K** | Clasificaciones técnicas | REUTILIZABLE, REPARABLE, RECICLABLE, NO_RECUPERABLE | 4 |
| **C** | Categorías de dispositivo | Laptop, Computadora de escritorio, Monitor, Impresora, Teléfono móvil, Tablet, Equipo de red | 7 |
| **T** | Tipos de centro (destinos) | ACOPIO, REACONDICIONAMIENTO, RECICLAJE, DISPOSICION, BENEFICIARIO | 5 |
| **N** | Centros de la red | n₁ … n₇ (ver §5) | 7 |
| **U** | Usuarios | usuarios sintéticos `@demo.local` | variable |
| **D** | Dispositivos | equipos registrados | variable |

Subconjuntos que usan las reglas:

- **K_A** = {REUTILIZABLE, REPARABLE} ⊂ K: clasificaciones asignables a un beneficiario. En la base es la columna `clasificacion.es_asignable_beneficiario`.
- **E_F** = {ASIGNADO, VALORIZADO, DISPOSICION} ⊂ E: estados finales de tratamiento, desde los que se puede cerrar.
- **E_T** = {REACONDICIONAMIENTO, ASIGNADO, RECICLAJE, VALORIZADO, DISPOSICION} ⊂ E: estados de tratamiento.
  Se cumple E_F ⊂ E_T y E_T ∩ {REGISTRADO, RECOLECTADO, EVALUADO, CERRADO} = ∅.
- **K_A ∪ {RECICLABLE, NO_RECUPERABLE} = K** y **K_A ∩ {RECICLABLE, NO_RECUPERABLE} = ∅**, así que
  {K_A, K∖K_A} es una partición de K.

## 2. Funciones (RF-MD-02)

| Función | Definición | Tipo | Dónde se implementa |
|---|---|---|---|
| rol: U → R | rol de cada usuario | total, no inyectiva | `usuario.rol_id NOT NULL` |
| estado: D → E | estado actual del dispositivo | total | `dispositivo.estado_id NOT NULL` |
| categoría: D → C | categoría del equipo | total | `dispositivo.categoria_id NOT NULL` |
| clasif: D ⇀ K | clasificación técnica | **parcial**: no está definida hasta la evaluación | `dispositivo.clasificacion_id` admite NULL |
| tipo: N → T | tipo de cada centro | total, sobreyectiva (los 5 tipos tienen centro) | `centro.tipo_centro_id` |
| código: D → Σ* | identificador único | total e **inyectiva** (RN-01) | `dispositivo.codigo_unico UNIQUE` |
| c: N × N → ℝ≥0 | capacidad de la conexión en un escenario (0 si no existe) | total | `arista_red.capacidad CHECK (capacidad >= 0)` |

La función `código` es inyectiva: dos dispositivos distintos nunca comparten código
(d₁ ≠ d₂ ⇒ código(d₁) ≠ código(d₂)). Esto cumple la primera mitad de RN-01, y la base lo
garantiza con la restricción `UNIQUE`.

## 3. Relaciones (RF-MD-02)

### 3.1 Relación de transición de estados δ ⊆ E × E

δ = {(REGISTRADO, RECOLECTADO), (RECOLECTADO, EVALUADO), (EVALUADO, REACONDICIONAMIENTO),
(EVALUADO, RECICLAJE), (EVALUADO, DISPOSICION), (REACONDICIONAMIENTO, ASIGNADO),
(ASIGNADO, CERRADO), (RECICLAJE, VALORIZADO), (VALORIZADO, CERRADO), (DISPOSICION, CERRADO)}

Son |δ| = 10 pares, guardados en la tabla `transicion_estado`. La función `fn_cambiar_estado`
rechaza cualquier cambio (eᵢ, eⱼ) ∉ δ.

```mermaid
graph LR
  REGISTRADO --> RECOLECTADO --> EVALUADO
  EVALUADO --> REACONDICIONAMIENTO --> ASIGNADO --> CERRADO
  EVALUADO --> RECICLAJE --> VALORIZADO --> CERRADO
  EVALUADO --> DISPOSICION --> CERRADO
```

Propiedades de δ:

| Propiedad | ¿Se cumple? | Justificación |
|---|---|---|
| Reflexiva | No | ningún (e, e) ∈ δ: un estado no transita a sí mismo |
| Irreflexiva | **Sí** | se sigue de lo anterior |
| Simétrica | No | (REGISTRADO, RECOLECTADO) ∈ δ pero (RECOLECTADO, REGISTRADO) ∉ δ |
| Antisimétrica | **Sí** | nunca están (a, b) y (b, a) a la vez |
| Transitiva | No | (REGISTRADO, RECOLECTADO), (RECOLECTADO, EVALUADO) ∈ δ, pero (REGISTRADO, EVALUADO) ∉ δ: no se puede saltar etapas |

El grafo de δ no tiene ciclos. Por eso su **cierre reflexivo-transitivo δ\*** ("e₂ es alcanzable
desde e₁") es un **orden parcial** sobre E: es reflexivo, antisimétrico y transitivo. δ es
exactamente su diagrama de Hasse, porque no contiene pares redundantes. Este orden tiene
**mínimo** REGISTRADO y **máximo** CERRADO: todo ciclo de vida empieza y termina en el mismo
estado, y eso es lo que permite una trazabilidad de extremo a extremo (RN-01). El orden no es
total: REACONDICIONAMIENTO y RECICLAJE no son comparables, porque son ramas alternativas.

### 3.2 Relación de compatibilidad clasificación–destino β ⊆ K × T

β = {(k, BENEFICIARIO) : k ∈ K_A} ∪ {(k, t) : k ∈ K, t ∈ {RECICLAJE, DISPOSICION}}

Un equipo puede llegar a un beneficiario solo si su clasificación pertenece a K_A (RN-04).
Cualquier equipo puede ir a reciclaje o a disposición.

### 3.3 Relación de cierre ρ ⊆ E_F × T

ρ = {(ASIGNADO, BENEFICIARIO), (VALORIZADO, RECICLAJE), (DISPOSICION, DISPOSICION)}

ρ es una **función biyectiva** E_F → {BENEFICIARIO, RECICLAJE, DISPOSICION}: cada tratamiento
final tiene exactamente un tipo de destino válido. `sp_cerrar_trazabilidad` lo implementa con un
`CASE` y rechaza los pares que no pertenecen a ρ (RN-08).

### 3.4 Relación de acceso a evidencias π ⊆ R × Propósito

π = {(TECNICO_EVALUADOR, EVALUACION), (OPERADOR_CENTRO, RECEPCION), (COORDINADOR_LOGISTICO,
TRANSFERENCIA), (COORDINADOR_LOGISTICO, CIERRE)} ∪ {ADMINISTRADOR} × {RECEPCION, EVALUACION,
TRANSFERENCIA, CIERRE}

Un rol r puede subir una evidencia con propósito p si y solo si (r, p) ∈ π (RN-07,
`backend/app/routers/evidencias.py`).

---

## 4. Reglas de negocio en lógica proposicional (RF-MD-01)

Notación: ¬ (no), ∧ (y), ∨ (o), → (implica), ↔ (si y solo si). Se escribe 1 = verdadero y 0 = falso.
Para cada regla se indica dónde está implementada y qué prueba la verifica.

### Regla 1: RN-02, evaluación técnica

- t: el usuario tiene rol TECNICO_EVALUADOR
- a: el usuario está activo
- v: se permite registrar la evaluación

**v ↔ (t ∧ a)**

| t | a | t ∧ a | v |
|:-:|:-:|:-:|:-:|
| 1 | 1 | 1 | 1 |
| 1 | 0 | 0 | 0 |
| 0 | 1 | 0 | 0 |
| 0 | 0 | 0 | 0 |

Implementación: trigger `evaluacion_solo_tecnico` (`06_reglas.sql`). Prueba: `database/tests/02_reglas.sql`.

### Regla 2: RN-04, asignación a beneficiario

- k: la clasificación del equipo pertenece a K_A. Un equipo sin clasificar cuenta como k = 0, porque clasif es parcial.
- b: el equipo pasa al estado ASIGNADO (beneficiario)

**b → k**, que equivale a **¬b ∨ k** y a **¬(b ∧ ¬k)**

| b | k | ¬k | b ∧ ¬k | b → k |
|:-:|:-:|:-:|:-:|:-:|
| 1 | 1 | 0 | 0 | **1** |
| 1 | 0 | 1 | 1 | **0** ← caso bloqueado (no recuperable o sin clasificar) |
| 0 | 1 | 0 | 0 | 1 |
| 0 | 0 | 1 | 0 | 1 |

La forma ¬(b ∧ ¬k) es la condición que evalúa el trigger `dispositivo_reglas`: lanza el error
cuando b ∧ ¬k es verdadero.

### Regla 3: RN-03, cierre de una transferencia

- o: el origen está definido
- d: el destino existe y está activo
- r: hay un responsable que ejecuta
- e: hay al menos una evidencia (acta)
- x: la transferencia se puede ejecutar

**x ↔ (o ∧ d ∧ r ∧ e)**

Es una conjunción de 4 variables, así que de las 2⁴ = 16 combinaciones solo una da x = 1:

| o | d | r | e | x |
|:-:|:-:|:-:|:-:|:-:|
| 1 | 1 | 1 | 1 | **1** |
| 1 | 1 | 1 | 0 | 0 |
| 1 | 1 | 0 | 1 | 0 |
| 1 | 0 | 1 | 1 | 0 |
| 0 | 1 | 1 | 1 | 0 |
| *(las otras 11 combinaciones tienen al menos un 0)* | | | | 0 |

Por De Morgan, ¬x ↔ ¬o ∨ ¬d ∨ ¬r ∨ ¬e. Basta con que falte **un** dato para rechazar.
`sp_crear_transferencia` y `sp_ejecutar_transferencia` validan cada término por separado y rechazan con un mensaje propio (sin evidencia, destino inactivo, equipo fuera del origen…). El responsable es el usuario autenticado que ejecuta y queda en la auditoría.

### Regla 4: RN-05, capacidad de una arista

- w: existe la arista (origen, destino) en la red
- s: la cantidad transferida es menor o igual que la capacidad disponible (c(u,v) − usado)
- m: el movimiento se permite

**m ↔ (w ∧ s)**

| w | s | m |
|:-:|:-:|:-:|
| 1 | 1 | 1 |
| 1 | 0 | 0 |
| 0 | 1 | 0 |
| 0 | 0 | 0 |

La misma restricción, escrita como desigualdad, es la **restricción de capacidad** del modelo de
flujo (§6): 0 ≤ f(u,v) ≤ c(u,v). El trigger `flujo_dentro_de_capacidad` la verifica también
sobre los resultados guardados del algoritmo.

### Regla 5: RN-08, cierre de trazabilidad

- f: el estado del equipo pertenece a E_F
- g: el tipo del centro de destino corresponde al tratamiento, es decir (estado, tipo) ∈ ρ
- v: existe una evidencia de cierre del dispositivo
- h: se registra la fecha de confirmación. Siempre vale 1, porque la columna es `NOT NULL` y se llena en la misma transacción.
- z: se permite cerrar

**z ↔ (f ∧ g ∧ v ∧ h)**. Como h = 1 por construcción, **z ↔ (f ∧ g ∧ v)**.

| f | g | v | z |
|:-:|:-:|:-:|:-:|
| 1 | 1 | 1 | **1** |
| 1 | 1 | 0 | 0 |
| 1 | 0 | 1 | 0 |
| 1 | 0 | 0 | 0 |
| 0 | 1 | 1 | 0 |
| 0 | 1 | 0 | 0 |
| 0 | 0 | 1 | 0 |
| 0 | 0 | 0 | 0 |

Este es un ejemplo de simplificación con álgebra booleana: h = 1 y x ∧ 1 = x (identidad), así
que h desaparece de la expresión.

### Regla 6: RN-09, solicitud de recolección (regla propia del proyecto)

- p: el destino es un centro de ACOPIO activo
- q: el lote ya fue recibido
- a: el lote ya tiene una solicitud activa (PENDIENTE o PROGRAMADA)
- n: se puede crear la solicitud

**n ↔ (p ∧ ¬q ∧ ¬a)**

| p | q | a | ¬q | ¬a | n |
|:-:|:-:|:-:|:-:|:-:|:-:|
| 1 | 0 | 0 | 1 | 1 | **1** |
| 1 | 0 | 1 | 1 | 0 | 0 |
| 1 | 1 | 0 | 0 | 1 | 0 |
| 1 | 1 | 1 | 0 | 0 | 0 |
| 0 | 0 | 0 | 1 | 1 | 0 |
| 0 | 0 | 1 | 1 | 0 | 0 |
| 0 | 1 | 0 | 0 | 1 | 0 |
| 0 | 1 | 1 | 0 | 0 | 0 |

Por De Morgan: **¬n ↔ ¬p ∨ q ∨ a**. Esta disyunción corresponde exactamente a las tres ramas de
`trg_solicitud_al_crear` (`09_solicitudes.sql`). Prueba: `database/tests/04_solicitudes.sql`.

### Resumen de verificación

| Regla | Fórmula | Implementación | Prueba |
|---|---|---|---|
| RN-02 | v ↔ (t ∧ a) | trigger `evaluacion_solo_tecnico` | `02_reglas.sql` |
| RN-04 | b → k | trigger `dispositivo_reglas` | `02_reglas.sql` |
| RN-03 | x ↔ (o ∧ d ∧ r ∧ e) | `sp_ejecutar_transferencia` | `02_reglas.sql`, `backend/tests` |
| RN-05 | m ↔ (w ∧ s) | `sp_ejecutar_transferencia`, `flujo_dentro_de_capacidad` | `02_reglas.sql` |
| RN-08 | z ↔ (f ∧ g ∧ v) | `sp_cerrar_trazabilidad` | `02_reglas.sql`, `backend/tests` |
| RN-09 | n ↔ (p ∧ ¬q ∧ ¬a) | `trg_solicitud_al_crear` | `04_solicitudes.sql`, `test_solicitudes.py` |

---

## 5. La red como grafo dirigido con capacidades (RF-MD-03)

**G = (V, E, c)**, donde:

- **V** = N = {n₁ … n₇}: los centros de la red.
- **E ⊆ V × V**: las conexiones posibles de un escenario (tabla `arista_red`). No hay lazos,
  por la restricción `ck_arista_distinta`, ni aristas repetidas, por `uq_arista`.
- **c: E → ℝ≥0**: la capacidad en kg por mes.

| Nodo | Centro | Tipo | Papel en la red |
|---|---|---|---|
| n₁ | Acopio Campus Norte | ACOPIO | fuente |
| n₂ | Acopio Campus Sur | ACOPIO | fuente |
| n₃ | Taller de Reacondicionamiento | REACONDICIONAMIENTO | intermedio |
| n₄ | Planta de Reciclaje Verde Andino | RECICLAJE | intermedio |
| n₅ | Disposición Controlada Demo | DISPOSICION | sumidero |
| n₆ | Fundación Tecnología para Todos | BENEFICIARIO | sumidero |
| n₇ | Escuela Rural Los Pinos | BENEFICIARIO | sumidero |

**Fuentes y sumideros.** Las fuentes son los nodos con grado de entrada 0 y los sumideros, los
nodos con grado de salida 0 (`fuentes_y_sumideros`). Hay varias fuentes y varios sumideros, así
que se agregan una **súper-fuente s** con aristas (s, nᵢ) y un **súper-sumidero t** con aristas
(nⱼ, t). Esas aristas tienen capacidad "infinita": en la práctica, la suma de todas las
capacidades más 1. Así el problema queda con una sola fuente y un solo sumidero.

Escenario base:

```mermaid
graph LR
  n1[n1 Acopio Norte] -->|40| n3[n3 Taller]
  n1 -->|60| n4[n4 Reciclaje]
  n2[n2 Acopio Sur] -->|30| n3
  n2 -->|50| n4
  n2 -->|20| n5[n5 Disposición]
  n3 -->|35| n6[n6 Fundación]
  n3 -->|25| n7[n7 Escuela]
  n4 -->|25| n5
```

El dataset completo de los tres escenarios está en `math/datos/escenarios.csv`, exportado de las
tablas `escenario_red` y `arista_red`.

## 6. Flujo máximo y corte mínimo (RF-MD-04)

Un **flujo** es una función f: E → ℝ≥0 que cumple:

1. **Capacidad:** 0 ≤ f(u,v) ≤ c(u,v) para toda arista. Es la misma condición que RN-05.
2. **Conservación:** para todo v ∉ {s, t}, Σ f(u,v) = Σ f(v,w); lo que entra a un centro intermedio sale de él.
3. **No negatividad:** f(u,v) ≥ 0.

El valor del flujo es |f| = Σ f(s, v). Se busca el f que maximiza |f|.

Un **corte (S, V∖S)** separa s de t (s ∈ S, t ∉ S). Su capacidad es la suma de c(u,v) sobre las
aristas que van de S a V∖S. El **teorema de flujo máximo y corte mínimo** dice que el valor del
flujo máximo es igual a la capacidad del corte mínimo.

**Algoritmo: Edmonds-Karp** (`math/flujo_maximo.py`). Es Ford-Fulkerson en el que cada camino
aumentante se busca con BFS, es decir, se toma el más corto.

1. Construir la red residual con c_f(u,v) = c(u,v) − f(u,v) y aristas inversas.
2. Mientras exista un camino s → t en la red residual (BFS):
   - el cuello es el mínimo de c_f sobre el camino;
   - se aumenta el flujo en el cuello por todo el camino.
3. Al terminar, S = nodos alcanzables desde s en la residual. Las aristas de S a V∖S forman el
   **corte mínimo** y son las que limitan la red: los **cuellos de botella**.

Complejidad: O(|V|·|E|²). Con BFS, el número de aumentos está acotado por O(|V|·|E|) aunque las
capacidades sean decimales. En la red del proyecto (9 nodos con s y t) el cálculo es instantáneo.

**Integración con el sistema.** `POST /red/escenarios/{id}/flujo` lee las aristas desde la base,
ejecuta el algoritmo y guarda el resultado en `resultado_flujo` y `resultado_flujo_arista`. La
vista `v_cuellos_botella` expone las aristas del corte mínimo.

**Pruebas** (`math/test_flujo_maximo.py`, 6 pruebas):

- una red pequeña calculada a mano;
- el ejemplo clásico de Cormen (flujo 23);
- una red sin camino (flujo 0);
- el escenario base con varias fuentes y sumideros;
- los escenarios ampliado y falla del taller;
- el dataset CSV completo.

En todas se verifican la capacidad, la conservación y que el corte mínimo sea igual al flujo máximo.

### Prueba manual: escenario base

Caminos aumentantes en el orden en que BFS los encuentra (de menor a mayor longitud):

| # | Camino | Cuello | Acumulado |
|---|---|---:|---:|
| 1 | s → n₂ → n₅ → t | 20 | 20 |
| 2 | s → n₁ → n₃ → n₆ → t | 35 | 55 |
| 3 | s → n₁ → n₃ → n₇ → t | 5 | 60 |
| 4 | s → n₁ → n₄ → n₅ → t | 25 | 85 |
| 5 | s → n₂ → n₃ → n₇ → t | 20 | 105 |

Después del camino 5 no queda ningún camino aumentante:

- n₃ → n₆ (35/35) y n₃ → n₇ (25/25) están saturadas;
- n₄ → n₅ (25/25) y n₂ → n₅ (20/20) también lo están.

**Flujo máximo = 105 kg/mes.** S = {s, n₁, n₂, n₃, n₄}, y el corte está formado por n₂→n₅ (20),
n₃→n₆ (35), n₃→n₇ (25) y n₄→n₅ (25). Su capacidad es 20 + 35 + 25 + 25 = **105**, igual al flujo,
como dice el teorema. El orden de los caminos puede cambiar según el desempate de BFS, pero el
valor máximo es único.

## 7. Comparación de escenarios (RF-MD-05)

Resultados generados con `python3 math/comparar_escenarios.py`. El detalle por arista está en
`math/resultados/comparacion_escenarios.md`. Son los mismos valores que calcula la API.

| Escenario | Cambio respecto a la base | Flujo máximo | Variación | Corte mínimo |
|---|---|---:|---:|---|
| Base | — | **105** kg/mes | — | n₂→n₅, n₃→n₆, n₃→n₇, n₄→n₅ |
| Ampliado | n₃→n₆ 35→50, n₃→n₇ 25→40, n₄→n₅ 25→60 | **150** kg/mes | +42,9 % | n₁→n₃, n₂→n₃, n₂→n₅, n₄→n₅ |
| Falla del taller | se elimina n₃ con todas sus aristas | **45** kg/mes | −57,1 % | n₂→n₅, n₄→n₅ |

**Lectura de los resultados y recomendaciones:**

1. **En la base, los cuellos de botella están en la salida, no en la entrada.** Los dos acopios
   pueden enviar hasta 200 kg/mes (40+60+30+50+20), pero solo se procesan 105. Las salidas del
   taller hacia los beneficiarios (35 + 25) y la salida de la planta de reciclaje hacia
   disposición (25) están saturadas. Además, n₂ → n₄ queda con flujo 0: enviar más a reciclaje no
   sirve mientras la planta no pueda evacuar su residuo.
2. **Ampliar las salidas sube el flujo un 42,9 %, pero el cuello se desplaza.** En el escenario
   ampliado el corte mínimo pasa a las **entradas** del taller (40 + 30 = 70 kg/mes, justo la
   capacidad declarada del taller). Las salidas hacia disposición siguen en el corte: n₂ → n₅ (20)
   y n₄ → n₅ (60), con 70 + 20 + 60 = 150. Por eso n₃ → n₇ queda al 50 % (20/40): ampliar más esa
   arista no aporta nada. La siguiente inversión útil es aumentar lo que llega al taller.
3. **El taller es un punto único de fallo.** Sin él, el flujo cae a 45 kg/mes (−57,1 %) y
   ningún equipo llega a un beneficiario: se pierde toda la ruta de reúso, que es la de mayor
   valor social y ambiental. Recomendación: un segundo taller o un convenio de respaldo, y una
   alerta temprana cuando la carga del taller pase el 80 %. El dashboard ya muestra la capacidad
   utilizada por centro.
4. **La conexión n₄ → n₅ aparece en el corte mínimo de los tres escenarios.** La salida de la
   planta de reciclaje hacia disposición es el cuello más persistente de la red. Conviene
   negociar más capacidad de disposición o una segunda planta.

Estas conclusiones salen del corte mínimo y no de mirar capacidades sueltas, que es justamente lo
que aporta el modelo: muestra qué conexión limita a toda la red y cuál no.

## 8. Cómo reproducir

```bash
cd math && ../backend/venv/bin/pytest -q          # 6 pruebas del algoritmo
python3 math/comparar_escenarios.py               # regenera math/resultados/comparacion_escenarios.md
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U ecoraee_admin -d ecoraee < database/tests/03_vistas_indices.sql  # corte = flujo en la base
```
