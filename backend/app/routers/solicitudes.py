"""Solicitudes de recolección o entrega de un lote (caso de uso 6.2, regla RN-09).

Las reglas (destino de acopio activo, lote sin recibir, una solicitud activa por lote y
transiciones de estado) viven en la base: database/init/09_solicitudes.sql.
"""
from fastapi import APIRouter, Depends, HTTPException, Query

from ..db import get_conn
from ..deps import ADMIN, COMITE, COORDINADOR, GENERADOR, OPERADOR, require_roles
from ..schemas import CancelarSolicitudIn, ProgramarSolicitudIn, SolicitudIn

router = APIRouter(prefix="/solicitudes", tags=["Solicitudes de recolección"])
ESTADOS = {"PENDIENTE", "PROGRAMADA", "RECIBIDA", "CANCELADA"}

SELECT_SOLICITUD = """
SELECT s.id, s.tipo, s.estado, s.lote_id, l.codigo AS lote, l.organizacion_generadora_id,
       (SELECT count(*) FROM dispositivo d WHERE d.lote_id = l.id) AS equipos,
       (SELECT COALESCE(sum(d.peso_kg), 0) FROM dispositivo d WHERE d.lote_id = l.id) AS peso_kg,
       o.nombre AS organizacion, u.nombre_completo AS solicitante,
       s.centro_destino_id, c.nombre AS centro_destino,
       s.fecha_programada, s.observaciones, s.creada_en, s.actualizada_en
  FROM solicitud_recoleccion s
  JOIN lote l         ON l.id = s.lote_id
  JOIN organizacion o ON o.id = l.organizacion_generadora_id
  JOIN usuario u      ON u.id = s.solicitante_id
  JOIN centro c       ON c.id = s.centro_destino_id
"""


def _obtener(conn, solicitud_id: int, user: dict) -> dict:
    s = conn.execute(SELECT_SOLICITUD + " WHERE s.id = %s", (solicitud_id,)).fetchone()
    # Un generador solo ve las solicitudes de su organización (404 para no revelar las demás)
    if not s or (user["rol"] == GENERADOR and s["organizacion_generadora_id"] != user["organizacion_id"]):
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")
    return s


@router.post("", status_code=201)
def crear(body: SolicitudIn, conn=Depends(get_conn), user: dict = Depends(require_roles(GENERADOR, ADMIN))):
    """El generador solicita la recolección de su lote o informa que lo entregará en un acopio."""
    lote = conn.execute("SELECT organizacion_generadora_id FROM lote WHERE id = %s", (body.lote_id,)).fetchone()
    if not lote or (user["rol"] == GENERADOR and lote["organizacion_generadora_id"] != user["organizacion_id"]):
        raise HTTPException(status_code=404, detail="Lote no encontrado")
    fila = conn.execute(
        """INSERT INTO solicitud_recoleccion (tipo, lote_id, solicitante_id, centro_destino_id, observaciones)
           VALUES (%s, %s, %s, %s, %s) RETURNING id""",
        (body.tipo, body.lote_id, user["id"], body.centro_destino_id, body.observaciones)).fetchone()
    conn.commit()
    return _obtener(conn, fila["id"], user)


@router.get("")
def listar(estado: str | None = Query(default=None), conn=Depends(get_conn),
           user: dict = Depends(require_roles(GENERADOR, OPERADOR, COORDINADOR, ADMIN, COMITE))):
    sql, params, filtros = SELECT_SOLICITUD, [], []
    if estado:
        if estado not in ESTADOS:
            raise HTTPException(status_code=422, detail=f"Estado no válido. Use uno de: {', '.join(sorted(ESTADOS))}")
        filtros.append("s.estado = %s")
        params.append(estado)
    if user["rol"] == GENERADOR:
        filtros.append("l.organizacion_generadora_id = %s")
        params.append(user["organizacion_id"])
    if filtros:
        sql += " WHERE " + " AND ".join(filtros)
    # Primero lo que requiere acción (pendientes; luego programadas por fecha) y después el resto
    sql += """ ORDER BY CASE s.estado WHEN 'PENDIENTE' THEN 0 WHEN 'PROGRAMADA' THEN 1 ELSE 2 END,
                        s.fecha_programada NULLS LAST, s.id DESC LIMIT 200"""
    return conn.execute(sql, params).fetchall()


@router.post("/{solicitud_id}/programar")
def programar(solicitud_id: int, body: ProgramarSolicitudIn, conn=Depends(get_conn),
              user: dict = Depends(require_roles(OPERADOR, COORDINADOR, ADMIN))):
    """El centro fija (o cambia) la fecha de la recolección o de la entrega."""
    _obtener(conn, solicitud_id, user)
    conn.execute("UPDATE solicitud_recoleccion SET estado = 'PROGRAMADA', fecha_programada = %s WHERE id = %s",
                 (body.fecha_programada, solicitud_id))
    conn.commit()
    return _obtener(conn, solicitud_id, user)


@router.post("/{solicitud_id}/cancelar")
def cancelar(solicitud_id: int, body: CancelarSolicitudIn, conn=Depends(get_conn),
             user: dict = Depends(require_roles(GENERADOR, OPERADOR, COORDINADOR, ADMIN))):
    """Cancela una solicitud activa; el motivo queda en las observaciones."""
    _obtener(conn, solicitud_id, user)
    nota = f"Cancelada por {user['nombre_completo']}" + (f": {body.motivo}" if body.motivo else "")
    conn.execute(
        """UPDATE solicitud_recoleccion
              SET estado = 'CANCELADA', observaciones = concat_ws(E'\\n', observaciones, %s::text)
            WHERE id = %s""",
        (nota, solicitud_id))
    conn.commit()
    return _obtener(conn, solicitud_id, user)
