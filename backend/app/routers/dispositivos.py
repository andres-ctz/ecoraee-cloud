"""Lotes, dispositivos, recepción, evaluación técnica y ciclo de trazabilidad."""
from fastapi import APIRouter, Depends, HTTPException, Query

from ..db import get_conn
from ..deps import (ADMIN, BENEFICIARIA, COMITE, COORDINADOR, GENERADOR, OPERADOR,
                    REACONDICIONADOR, TECNICO, get_current_user, require_roles)
from ..schemas import (CambioEstadoIn, CierreIn, DispositivoIn, DispositivoUpdate, EvaluacionIn, LoteIn,
                       RecepcionIn)

router = APIRouter(tags=["Dispositivos y trazabilidad"])

# Estados que se gestionan desde el endpoint genérico de tratamiento.
# REGISTRADO/RECOLECTADO/EVALUADO tienen su propio endpoint; CERRADO exige destino y evidencia (RN-08).
ESTADOS_TRATAMIENTO = {"REACONDICIONAMIENTO", "ASIGNADO", "RECICLAJE", "VALORIZADO", "DISPOSICION"}

SELECT_DISPOSITIVO = """
SELECT d.id, d.codigo_unico, d.numero_serie, d.modelo, d.peso_kg,
       c.nombre AS categoria, m.nombre AS marca,
       e.codigo AS estado, cl.codigo AS clasificacion,
       d.lote_id, l.codigo AS lote, d.organizacion_generadora_id,
       ce.nombre AS centro_actual, d.creado_en
  FROM dispositivo d
  JOIN categoria_dispositivo c ON c.id = d.categoria_id
  JOIN marca m ON m.id = d.marca_id
  JOIN estado e ON e.id = d.estado_id
  LEFT JOIN clasificacion cl ON cl.id = d.clasificacion_id
  LEFT JOIN lote l ON l.id = d.lote_id
  LEFT JOIN centro ce ON ce.id = d.centro_actual_id
"""

# Quién puede consultar dispositivos (la entidad beneficiaria tendrá su propia vista más adelante)
puede_consultar = require_roles(GENERADOR, OPERADOR, TECNICO, COORDINADOR,
                                REACONDICIONADOR, ADMIN, COMITE)


def _org_de_la_peticion(user: dict, org_en_body: int | None) -> int:
    """Los generadores siempre registran a nombre de su organización."""
    if user["rol"] == GENERADOR:
        return user["organizacion_id"]
    org = org_en_body or user["organizacion_id"]
    return org


def _insertar_dispositivo(conn, d: DispositivoIn, lote_id: int | None, org_id: int, user_id: int) -> int:
    row = conn.execute(
        """INSERT INTO dispositivo (numero_serie, categoria_id, marca_id, modelo, lote_id,
                                    organizacion_generadora_id, peso_kg)
           VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id""",
        (d.numero_serie, d.categoria_id, d.marca_id, d.modelo, lote_id, org_id, d.peso_kg)).fetchone()
    conn.execute(
        """INSERT INTO historial_estado (dispositivo_id, estado_anterior_id, estado_nuevo_id,
                                         usuario_id, cambiado_en, nota)
           VALUES (%s, NULL, (SELECT id FROM estado WHERE codigo = 'REGISTRADO'), %s,
                   clock_timestamp(), 'Registro inicial')""", (row["id"], user_id))
    return row["id"]


def _obtener_visible(conn, user: dict, dispositivo_id: int) -> dict:
    """Devuelve el dispositivo o 404. Un generador solo ve los de su organización (RN-07)."""
    sql = SELECT_DISPOSITIVO + " WHERE d.id = %s"
    params: list = [dispositivo_id]
    if user["rol"] == GENERADOR:
        sql += " AND d.organizacion_generadora_id = %s"
        params.append(user["organizacion_id"])
    row = conn.execute(sql, params).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado")
    return row


# ---------------------------------------------------------------- Lotes
@router.post("/lotes", status_code=201)
def crear_lote(body: LoteIn, conn=Depends(get_conn),
               user: dict = Depends(require_roles(GENERADOR, OPERADOR, ADMIN))):
    """Registro por lotes: crea el lote y todos sus dispositivos en una sola transacción."""
    org_id = _org_de_la_peticion(user, body.organizacion_generadora_id)
    lote = conn.execute(
        """INSERT INTO lote (codigo, organizacion_generadora_id, creado_por)
           VALUES ('TMP-' || left(replace(gen_random_uuid()::text, '-', ''), 24), %s, %s) RETURNING id""", (org_id, user["id"])).fetchone()
    codigo = f"LOT-{lote['id']:04d}"
    conn.execute("UPDATE lote SET codigo = %s WHERE id = %s", (codigo, lote["id"]))
    ids = [_insertar_dispositivo(conn, d, lote["id"], org_id, user["id"]) for d in body.dispositivos]
    conn.commit()
    return {"lote_id": lote["id"], "codigo": codigo, "dispositivos": ids}


@router.get("/lotes")
def listar_lotes(conn=Depends(get_conn), user: dict = Depends(puede_consultar)):
    sql = """SELECT l.id, l.codigo, l.organizacion_generadora_id, l.creado_en,
                    count(d.id) AS cantidad_dispositivos,
                    EXISTS (SELECT 1 FROM recepcion r WHERE r.lote_id = l.id) AS recibido
               FROM lote l LEFT JOIN dispositivo d ON d.lote_id = l.id"""
    params: list = []
    if user["rol"] == GENERADOR:
        sql += " WHERE l.organizacion_generadora_id = %s"
        params.append(user["organizacion_id"])
    sql += " GROUP BY l.id ORDER BY l.id DESC"
    return conn.execute(sql, params).fetchall()


@router.post("/lotes/{lote_id}/recepcion", status_code=201)
def recibir_lote(lote_id: int, body: RecepcionIn, conn=Depends(get_conn),
                 user: dict = Depends(require_roles(OPERADOR, ADMIN))):
    """El operador recibe el lote en un centro de acopio: todos sus dispositivos pasan a
    RECOLECTADO. Es atómico: si falla uno, no se recibe ninguno (RN-06)."""
    if not conn.execute("SELECT 1 FROM lote WHERE id = %s", (lote_id,)).fetchone():
        raise HTTPException(status_code=404, detail="Lote no encontrado")
    centro = conn.execute(
        """SELECT c.activo, t.codigo AS tipo FROM centro c
             JOIN tipo_centro t ON t.id = c.tipo_centro_id WHERE c.id = %s""", (body.centro_id,)).fetchone()
    if not centro or not centro["activo"] or centro["tipo"] != "ACOPIO":
        raise HTTPException(status_code=422, detail="El centro debe existir, estar activo y ser de tipo ACOPIO")

    conn.execute(
        """INSERT INTO recepcion (solicitud_id, lote_id, centro_id, operador_id, observaciones)
           VALUES ((SELECT id FROM solicitud_recoleccion
                     WHERE lote_id = %s AND estado IN ('PENDIENTE', 'PROGRAMADA')),
                   %s, %s, %s, %s)""",
        (lote_id, lote_id, body.centro_id, user["id"], body.observaciones))
    # La solicitud activa (si la hay) queda RECIBIDA; las canceladas no cambian (RN-09)
    conn.execute("""UPDATE solicitud_recoleccion SET estado = 'RECIBIDA'
                     WHERE lote_id = %s AND estado IN ('PENDIENTE', 'PROGRAMADA')""", (lote_id,))
    ids = [r["id"] for r in conn.execute(
        "SELECT id FROM dispositivo WHERE lote_id = %s ORDER BY id", (lote_id,)).fetchall()]
    for dispositivo_id in ids:
        conn.execute("UPDATE dispositivo SET centro_actual_id = %s WHERE id = %s", (body.centro_id, dispositivo_id))
        conn.execute("SELECT fn_cambiar_estado(%s, 'RECOLECTADO', %s, 'Recibido en centro')",
                     (dispositivo_id, user["id"]))
    conn.commit()
    return {"lote_id": lote_id, "centro_id": body.centro_id, "dispositivos_recolectados": len(ids)}


# ---------------------------------------------------------------- Dispositivos
@router.post("/dispositivos", status_code=201)
def crear_dispositivo(body: DispositivoIn, conn=Depends(get_conn),
                      user: dict = Depends(require_roles(GENERADOR, OPERADOR, ADMIN))):
    org_id = _org_de_la_peticion(user, body.organizacion_generadora_id)
    if body.lote_id is not None:
        lote = conn.execute("SELECT organizacion_generadora_id FROM lote WHERE id = %s", (body.lote_id,)).fetchone()
        if not lote:
            raise HTTPException(status_code=404, detail="Lote no encontrado")
        if lote["organizacion_generadora_id"] != org_id:
            raise HTTPException(status_code=422, detail="El lote pertenece a otra organización")
    nuevo_id = _insertar_dispositivo(conn, body, body.lote_id, org_id, user["id"])
    conn.commit()
    return {"id": nuevo_id}


@router.get("/dispositivos")
def listar_dispositivos(estado: str | None = None, lote_id: int | None = None, centro_id: int | None = None,
                        limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
                        conn=Depends(get_conn), user: dict = Depends(puede_consultar)):
    condiciones, params = [], []
    if estado:
        condiciones.append("e.codigo = %s"); params.append(estado.upper())
    if lote_id:
        condiciones.append("d.lote_id = %s"); params.append(lote_id)
    if centro_id:
        condiciones.append("d.centro_actual_id = %s"); params.append(centro_id)
    if user["rol"] == GENERADOR:
        condiciones.append("d.organizacion_generadora_id = %s"); params.append(user["organizacion_id"])
    sql = SELECT_DISPOSITIVO + (" WHERE " + " AND ".join(condiciones) if condiciones else "")
    sql += " ORDER BY d.id LIMIT %s OFFSET %s"
    return conn.execute(sql, params + [limit, offset]).fetchall()


@router.get("/dispositivos/{dispositivo_id}")
def obtener_dispositivo(dispositivo_id: int, conn=Depends(get_conn), user: dict = Depends(puede_consultar)):
    return _obtener_visible(conn, user, dispositivo_id)


@router.get("/dispositivos/{dispositivo_id}/trazabilidad")
def trazabilidad(dispositivo_id: int, conn=Depends(get_conn), user: dict = Depends(puede_consultar)):
    """Línea de trazabilidad completa: historial ordenado, evaluaciones y cierre (RF-INT-03)."""
    dispositivo = _obtener_visible(conn, user, dispositivo_id)
    historial = conn.execute(
        """SELECT ea.codigo AS estado_anterior, en.codigo AS estado_nuevo,
                  u.nombre_completo AS usuario, h.cambiado_en, h.nota
             FROM historial_estado h
             LEFT JOIN estado ea ON ea.id = h.estado_anterior_id
             JOIN estado en ON en.id = h.estado_nuevo_id
             JOIN usuario u ON u.id = h.usuario_id
            WHERE h.dispositivo_id = %s ORDER BY h.id""", (dispositivo_id,)).fetchall()
    evaluaciones = conn.execute(
        """SELECT cl.codigo AS clasificacion, u.nombre_completo AS tecnico, ev.observaciones, ev.evaluada_en
             FROM evaluacion_tecnica ev
             JOIN clasificacion cl ON cl.id = ev.clasificacion_id
             JOIN usuario u ON u.id = ev.tecnico_id
            WHERE ev.dispositivo_id = %s ORDER BY ev.id""", (dispositivo_id,)).fetchall()
    cierre = conn.execute(
        """SELECT c.nombre AS centro_destino, ct.tipo_destino, ct.fecha_confirmacion
             FROM cierre_trazabilidad ct JOIN centro c ON c.id = ct.centro_destino_id
            WHERE ct.dispositivo_id = %s""", (dispositivo_id,)).fetchone()
    return {"dispositivo": dispositivo, "historial": historial, "evaluaciones": evaluaciones, "cierre": cierre}


@router.post("/dispositivos/{dispositivo_id}/evaluacion", status_code=201)
def evaluar(dispositivo_id: int, body: EvaluacionIn, conn=Depends(get_conn),
            user: dict = Depends(require_roles(TECNICO))):
    """RN-02: solo un técnico evaluador registra evaluaciones o cambia la clasificación."""
    actual = conn.execute(
        "SELECT e.codigo AS estado FROM dispositivo d JOIN estado e ON e.id = d.estado_id "
        "WHERE d.id = %s FOR UPDATE OF d", (dispositivo_id,)).fetchone()
    if not actual:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado")
    if actual["estado"] not in ("RECOLECTADO", "EVALUADO"):
        raise HTTPException(status_code=409,
                            detail=f"No se puede evaluar un dispositivo en estado {actual['estado']}")
    conn.execute(
        """INSERT INTO evaluacion_tecnica (dispositivo_id, tecnico_id, clasificacion_id, observaciones)
           VALUES (%s, %s, %s, %s)""", (dispositivo_id, user["id"], body.clasificacion_id, body.observaciones))
    conn.execute("UPDATE dispositivo SET clasificacion_id = %s WHERE id = %s",
                 (body.clasificacion_id, dispositivo_id))
    if actual["estado"] == "RECOLECTADO":
        conn.execute("SELECT fn_cambiar_estado(%s, 'EVALUADO', %s, 'Evaluación técnica registrada')",
                     (dispositivo_id, user["id"]))
    conn.commit()
    return {"dispositivo_id": dispositivo_id, "clasificacion_id": body.clasificacion_id}


@router.post("/dispositivos/{dispositivo_id}/estado")
def cambiar_estado(dispositivo_id: int, body: CambioEstadoIn, conn=Depends(get_conn),
                   user: dict = Depends(require_roles(COORDINADOR, REACONDICIONADOR, ADMIN))):
    """Avanza el dispositivo por su ruta de tratamiento. Las transiciones inválidas las rechaza
    la función de base de datos (CP-03)."""
    destino = body.estado.upper()
    if destino == "CERRADO":
        raise HTTPException(status_code=422,
                            detail="El cierre requiere destino final, fecha y evidencia (RN-08) y se registra aparte")
    if destino not in ESTADOS_TRATAMIENTO:
        raise HTTPException(status_code=422,
                            detail=f"Estado no gestionable aquí. Permitidos: {sorted(ESTADOS_TRATAMIENTO)}")
    if destino == "ASIGNADO":
        # RN-04: un dispositivo no recuperable no puede asignarse a un beneficiario.
        fila = conn.execute(
            """SELECT cl.es_asignable_beneficiario AS asignable FROM dispositivo d
                 LEFT JOIN clasificacion cl ON cl.id = d.clasificacion_id WHERE d.id = %s""",
            (dispositivo_id,)).fetchone()
        if fila and not fila["asignable"]:
            raise HTTPException(status_code=409,
                                detail="RN-04: este dispositivo no es asignable a un beneficiario")
    conn.execute("SELECT fn_cambiar_estado(%s, %s, %s, %s)", (dispositivo_id, destino, user["id"], body.nota))
    conn.commit()
    return {"dispositivo_id": dispositivo_id, "estado": destino}


@router.patch("/dispositivos/{dispositivo_id}")
def actualizar_dispositivo(dispositivo_id: int, body: DispositivoUpdate, conn=Depends(get_conn),
                           user: dict = Depends(require_roles(GENERADOR, OPERADOR, ADMIN))):
    """Corrige los datos de un equipo, solo mientras siga REGISTRADO (antes de la recolección)."""
    actual = _obtener_visible(conn, user, dispositivo_id)
    if actual["estado"] != "REGISTRADO":
        raise HTTPException(status_code=409, detail="Solo se pueden corregir equipos en estado REGISTRADO")
    cambios = body.model_dump(exclude_unset=True)
    if not cambios:
        raise HTTPException(status_code=422, detail="No hay campos para actualizar")
    columnas = {"numero_serie", "categoria_id", "marca_id", "modelo", "peso_kg"}   # lista blanca
    sets = ", ".join(f"{c} = %s" for c in cambios if c in columnas)
    conn.execute(f"UPDATE dispositivo SET {sets} WHERE id = %s", [cambios[c] for c in cambios if c in columnas] + [dispositivo_id])
    conn.commit()
    return _obtener_visible(conn, user, dispositivo_id)


@router.delete("/dispositivos/{dispositivo_id}", status_code=204)
def eliminar_dispositivo(dispositivo_id: int, conn=Depends(get_conn),
                         user: dict = Depends(require_roles(GENERADOR, OPERADOR, ADMIN))):
    """Elimina un equipo registrado por error. Solo en estado REGISTRADO y sin evidencias.
    El borrado queda en la tabla de auditoría con los datos anteriores."""
    actual = _obtener_visible(conn, user, dispositivo_id)
    if actual["estado"] != "REGISTRADO":
        raise HTTPException(status_code=409, detail="Solo se pueden eliminar equipos en estado REGISTRADO")
    if conn.execute("SELECT 1 FROM evidencia WHERE dispositivo_id = %s", (dispositivo_id,)).fetchone():
        raise HTTPException(status_code=409, detail="El equipo tiene evidencias: elimínalas primero")
    conn.execute("DELETE FROM historial_estado WHERE dispositivo_id = %s", (dispositivo_id,))
    conn.execute("DELETE FROM dispositivo WHERE id = %s", (dispositivo_id,))
    conn.commit()


@router.post("/dispositivos/{dispositivo_id}/cierre")
def cerrar_trazabilidad(dispositivo_id: int, body: CierreIn, conn=Depends(get_conn),
                        user: dict = Depends(require_roles(COORDINADOR, ADMIN))):
    """Cierre de trazabilidad (RN-08): destino final, fecha y evidencia. La validación está en la base."""
    conn.execute("SELECT sp_cerrar_trazabilidad(%s, %s, %s, %s)",
                 (dispositivo_id, body.centro_destino_id, body.evidencia_id, user["id"]))
    conn.commit()
    return {"dispositivo_id": dispositivo_id, "estado": "CERRADO"}


# ---------------------------------------------------------------- Indicadores
@router.get("/indicadores/resumen")
def resumen(conn=Depends(get_conn),
            _: dict = Depends(require_roles(ADMIN, COORDINADOR, OPERADOR, TECNICO, COMITE))):
    por_estado = conn.execute(
        """SELECT e.codigo AS estado, count(d.id) AS cantidad, coalesce(sum(d.peso_kg), 0) AS peso_kg
             FROM estado e LEFT JOIN dispositivo d ON d.estado_id = e.id
            GROUP BY e.id, e.codigo ORDER BY e.id""").fetchall()
    total = conn.execute("SELECT count(*) AS n FROM dispositivo").fetchone()["n"]
    cerrados = conn.execute("SELECT count(*) AS n FROM cierre_trazabilidad").fetchone()["n"]
    return {"total_dispositivos": total, "trazabilidad_cerrada": cerrados,
            "trazabilidad_cerrada_pct": round(100 * cerrados / total, 1) if total else 0.0,
            "por_estado": por_estado}
