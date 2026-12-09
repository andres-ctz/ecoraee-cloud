# 3. Evaluación ética, social y ambiental y matriz de riesgos (RF-IN-03, RNF-10)

> **Borrador de trabajo** para revisión del equipo.

## 3.1 Dimensiones evaluadas

| Dimensión | Pregunta | Hallazgo | Estado en el sistema |
|---|---|---|---|
| **Privacidad** | ¿Qué datos personales toca el sistema? | Tres fuentes: los usuarios (nombre y correo), las **fotos de evidencia** (pueden mostrar personas, placas o documentos) y, la más grave, **los datos que quedan dentro de los equipos donados**. | Solo datos sintéticos; contraseñas con bcrypt; la página pública solo muestra agregados; evidencias en almacenamiento privado con acceso por rol y propósito (RN-07). **Falta** garantizar el borrado de los equipos (ver R1). |
| **Acceso** | ¿Quién puede usar la plataforma y quién no? | Requiere conectividad y alfabetización digital. Los generadores sin transporte quedaban fuera. | Modalidades RECOLECCIÓN y ENTREGA; interfaz liviana; lenguaje llano; `prefers-reduced-motion`. |
| **Propiedad** | ¿De quién son los equipos y los datos? | El equipo pasa del generador a la red y luego a la beneficiaria, pero eso no queda documentado como cesión. Los datos de trazabilidad los custodia la operadora. | El historial registra cada cambio con autor y fecha (RN-01, auditoría). **Falta** el acta de cesión de propiedad a la beneficiaria. |
| **Poder** | ¿Quién decide? | Las decisiones de destino las toman técnicos y coordinación (RN-02); las beneficiarias no participan. | Separación de funciones por rol; auditoría. **Falta** un canal para la voz de las beneficiarias. |
| **Dependencia tecnológica** | ¿Qué pasa si cambia el proveedor o el presupuesto? | Todo corre en AWS. | Stack abierto (PostgreSQL, FastAPI, React); la base se recrea desde scripts (RNF-09); respaldo lógico portable con `pg_dump`. El riesgo baja, pero no desaparece. |
| **Justicia ambiental** | ¿Quién carga con lo que no se recupera? | La disposición controlada concentra el impacto en su entorno; la red solo mide kilogramos. | El modelo de red muestra cuánto termina en disposición (n₅). **Falta** un indicador del impacto en el entorno. |
| **Trabajo** | ¿A quién beneficia y a quién desplaza la formalización? | Puede desplazar a los recicladores de base. | Propuesta de rol de gestor comunitario (intervención). |

## 3.2 Matriz de riesgos

Escala: P = probabilidad e I = impacto, de 1 (bajo) a 3 (alto); nivel = P × I.

| # | Riesgo | Dimensión | P | I | Nivel | Control existente | Control propuesto |
|---|---|---|:-:|:-:|:-:|---|---|
| R1 | Un equipo donado conserva datos personales del usuario anterior | Privacidad | 3 | 3 | **9** | ninguno | **RN-10: borrado certificado antes de asignar** (ver §3.3) |
| R2 | Una foto de evidencia expone a una persona o un documento | Privacidad | 2 | 3 | **6** | acceso por rol y propósito; bucket privado | guía de captura (solo el equipo, sin rostros); revisión antes del cierre |
| R3 | Se filtran credenciales o datos de la base | Seguridad | 1 | 3 | 3 | `.env` fuera del repositorio, bcrypt, JWT, mínimo privilegio, auditoría | secretos en AWS Secrets Manager; RDS en subred privada |
| R4 | Los recicladores de base son desplazados por la formalización | Trabajo, exclusión | 2 | 3 | **6** | ninguno | rol de gestor comunitario y puntos de acopio comunitarios |
| R5 | Las beneficiarias reciben equipos que no les sirven | Poder, acceso | 2 | 2 | 4 | clasificación técnica (RN-02, RN-04) | registro de necesidades y retroalimentación |
| R6 | El taller se satura y los equipos reparables terminan en reciclaje | Ambiental | 3 | 2 | **6** | análisis de flujo y capacidad por centro | alerta al 80 % de capacidad; taller de respaldo |
| R7 | Se termina el presupuesto de la nube y se pierde el historial | Dependencia | 2 | 3 | **6** | scripts reproducibles, `pg_dump` | presupuesto y alarmas de costo; respaldo exportable en un formato abierto |
| R8 | Una persona sin acceso digital no puede entregar sus equipos | Acceso | 2 | 2 | 4 | modalidad ENTREGA | punto de acopio con registro asistido por el operador |
| R9 | Las cifras públicas se interpretan como impacto real | Comunicación | 2 | 2 | 4 | etiqueta "datos demo" | mantener la etiqueta hasta tener un piloto real |

Los riesgos de nivel 6 o más (R1, R2, R4, R6, R7) tienen controles propuestos en la intervención
(documento 04).

## 3.3 Modificación concreta del diseño derivada del análisis

El criterio global 10 del proyecto exige que el análisis social y ético modifique los requisitos
o el diseño. Estas son las modificaciones:

| Origen en el análisis | Cambio | Estado |
|---|---|---|
| Acceso: generadores sin transporte | La solicitud admite **RECOLECCIÓN** o **ENTREGA**, más observaciones libres (horario, punto de retiro) | **implementado** (RN-09, `POST /solicitudes`) |
| Privacidad: la página pública | El endpoint público `/publico/resumen` expone **solo agregados**, sin nombres, correos ni series | **implementado** |
| Privacidad: evidencias | Cada evidencia tiene un **propósito** y solo la ven los roles de ese propósito | **implementado** (RN-07) |
| Privacidad: datos de los usuarios | Solo datos sintéticos (`@demo.local`, organizaciones "(demo)") | **implementado** |
| Privacidad: R1 | **Nuevo requisito RN-10:** un equipo no puede pasar a ASIGNADO (beneficiario) sin una evidencia con propósito BORRADO, es decir, un certificado de borrado seguro del almacenamiento | **propuesto**: se suma a la regla RN-04 en el mismo trigger |
| Poder: R5 | Las beneficiarias registran sus necesidades y confirman la recepción, y esa confirmación forma parte del cierre (RN-08) | **propuesto** |

RN-10 es el cambio de mayor impacto. Se expresa en lógica igual que las demás reglas:
**b → (k ∧ s)**, donde b = asignar a un beneficiario, k = clasificación asignable y s = existe un
certificado de borrado.
