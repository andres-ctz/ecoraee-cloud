# 4. Intervención innovadora responsable e indicadores (RF-IN-04)

> **Borrador de trabajo** para revisión del equipo.

## 4.1 La intervención: "Red Circular de Barrio"

**Problema que ataca.** El análisis de flujo muestra que la red pierde valor en la salida:

- el taller de reacondicionamiento y las salidas hacia los beneficiarios limitan el flujo;
- sin el taller, ningún equipo llega a una escuela.

El análisis ético añade tres riesgos altos: los datos que quedan en los equipos donados (R1), el
desplazamiento de los recicladores de base (R4) y la falta de voz de las beneficiarias (R5).

**Propuesta.** Un piloto de 6 meses con tres componentes que se refuerzan entre sí:

| Componente | Qué es | Riesgo que atiende | Cómo se apoya en el sistema |
|---|---|---|---|
| **1. Gestores comunitarios** | Se formaliza a recicladores de base como operadores de un **punto de acopio comunitario**. Reciben formación en manipulación segura y un pago por lote trazado. | R4, R8 | un centro tipo ACOPIO más; el rol de operador; las solicitudes de tipo ENTREGA |
| **2. Borrado certificado y taller-escuela** | Estudiantes de la universidad, en prácticas, borran y reparan equipos en un segundo taller. Así crece la capacidad de la arista crítica y cada equipo sale con un certificado de borrado. | R1, R6 | regla RN-10; una evidencia con propósito BORRADO; una arista nueva en el escenario de red |
| **3. Voz de las beneficiarias** | Las beneficiarias registran qué necesitan (tipo de equipo, uso, accesibilidad) y confirman la recepción y el uso a los 3 meses. | R5 | registro de necesidades; la confirmación forma parte del cierre (RN-08) |

**Mecanismos de participación:**

- Una mesa trimestral con gestores comunitarios, beneficiarias, el taller y la coordinación. Sus
  acuerdos llegan al comité de arquitectura como **solicitudes de cambio** de requisitos.
- Un formulario de retroalimentación por equipo entregado. Es corto, puede llenarlo el docente de
  la escuela y no requiere cuenta.
- Publicación trimestral de los indicadores en la página pública (solo agregados).

## 4.2 Indicadores

Cada indicador tiene una fórmula y una fuente en el sistema, así que es verificable (principio de
producto 1). **La línea base se mide al iniciar el piloto.** Los valores de la base demo son
sintéticos e incluyen los datos que crean las pruebas automáticas, así que no sirven como línea
base.

### Ambientales

| Indicador | Fórmula | Fuente en el sistema | Meta del piloto |
|---|---|---|---|
| A1. Tasa de recuperación | kg con cierre en BENEFICIARIO o RECICLAJE ÷ kg cerrados | `cierre_trazabilidad` + `dispositivo.peso_kg` | ≥ 80 % |
| A2. Tasa de reúso | equipos cerrados en BENEFICIARIO ÷ equipos cerrados | `cierre_trazabilidad.tipo_destino` | +50 % respecto a la línea base |
| A3. Desvío a disposición | kg cerrados en DISPOSICION ÷ kg cerrados | `cierre_trazabilidad` | ≤ 20 % |
| A4. Capacidad de la red | flujo máximo del escenario vigente (kg/mes) | `POST /red/escenarios/{id}/flujo` | pasar de 105 a ≥ 150 kg/mes con el segundo taller |
| A5. Trazabilidad completa | equipos cerrados con evidencia ÷ equipos que salieron de la red | `/indicadores/resumen` | 100 % |

### Sociales

| Indicador | Fórmula | Fuente | Meta del piloto |
|---|---|---|---|
| S1. Equipos útiles entregados | equipos ASIGNADOS con uso confirmado a los 3 meses | confirmación de la beneficiaria | ≥ 70 % de los entregados |
| S2. Necesidades atendidas | necesidades registradas con un equipo asignado ÷ necesidades registradas | registro de necesidades | ≥ 60 % |
| S3. Inclusión laboral | gestores comunitarios activos y su ingreso por lotes trazados | centros comunitarios + lotes | ≥ 3 gestores |
| S4. Privacidad | equipos asignados con certificado de borrado ÷ equipos asignados | evidencias con propósito BORRADO | 100 % (RN-10) |
| S5. Acceso | solicitudes de tipo ENTREGA en puntos comunitarios ÷ total de solicitudes | `solicitud_recoleccion.tipo` | seguimiento, sin meta |
| S6. Voz | acuerdos de la mesa trimestral convertidos en cambios aprobados por el comité | actas del comité | ≥ 1 por trimestre |

## 4.3 Sostenibilidad de la intervención

| Dimensión | Cómo se sostiene |
|---|---|
| Económica | Pago por tratamiento de los gestores autorizados; el ahorro de la universidad en disposición; las prácticas preprofesionales cubren parte del taller-escuela. |
| Técnica | Stack abierto, scripts reproducibles, costos de nube con presupuesto y alarmas (RNF-08). |
| Social | La mesa trimestral da continuidad. Los gestores comunitarios tienen un ingreso ligado a la trazabilidad, así que les conviene que el sistema funcione. |
| Ambiental | El modelo de red identifica dónde invertir (corte mínimo) antes de gastar. |
