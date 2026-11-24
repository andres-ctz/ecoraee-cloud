"""Transferencias entre centros: la lógica atómica (RN-03, RN-05, RN-06) vive en la base de datos."""
from fastapi import APIRouter, Depends, HTTPException

from ..db import get_conn
from ..deps import ADMIN, COMITE, COORDINADOR, require_roles
from ..schemas import TransferenciaIn

router = APIRouter(prefix="/transferencias", tags=["Transferencias"])
puede_gestionar = require_roles(COORDINADOR, ADMIN)


@router.post("", status_code=201)
def crear(body: TransferenciaIn, conn=Depends(get_conn), user: dict = Depends(puede_gestionar)):
    fila = conn.execute("SELECT sp_crear_transferencia(%s, %s, %s, %s::bigint[]) AS id",
                        (body.centro_origen_id, body.centro_destino_id, user["id"], body.dispositivos)).fetchone()
    conn.commit()
    return {"id": fila["id"]}


@router.get("")
def listar(conn=Depends(get_conn), _: dict = Depends(require_roles(COORDINADOR, ADMIN, COMITE))):
    return conn.execute(
        """SELECT t.id, co.nombre AS origen, cd.nombre AS destino, t.estado, t.creada_en, t.cerrada_en,
                  count(td.dispositivo_id) AS equipos, COALESCE(sum(d.peso_kg), 0) AS peso_kg,
                  (SELECT count(*) FROM evidencia e WHERE e.transferencia_id = t.id) AS evidencias
             FROM transferencia t
             JOIN centro co ON co.id = t.centro_origen_id JOIN centro cd ON cd.id = t.centro_destino_id
             LEFT JOIN transferencia_detalle td ON td.transferencia_id = t.id
             LEFT JOIN dispositivo d ON d.id = td.dispositivo_id
            GROUP BY t.id, co.nombre, cd.nombre ORDER BY t.id DESC LIMIT 100""").fetchall()


@router.post("/{transferencia_id}/ejecutar")
def ejecutar(transferencia_id: int, conn=Depends(get_conn), user: dict = Depends(puede_gestionar)):
    """Mueve todos los equipos al destino o ninguno (RN-06). Exige evidencia (RN-03) y capacidad (RN-05)."""
    if not conn.execute("SELECT 1 FROM transferencia WHERE id = %s", (transferencia_id,)).fetchone():
        raise HTTPException(status_code=404, detail="Transferencia no encontrada")
    conn.execute("SELECT sp_ejecutar_transferencia(%s)", (transferencia_id,))
    conn.commit()
    return {"id": transferencia_id, "estado": "CERRADA"}
