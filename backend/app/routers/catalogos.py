from fastapi import APIRouter, Depends

from ..db import get_conn
from ..deps import get_current_user

router = APIRouter(prefix="/catalogos", tags=["Catálogos"],
                   dependencies=[Depends(get_current_user)])


@router.get("/estados")
def estados(conn=Depends(get_conn)):
    return conn.execute("SELECT id, codigo, nombre, es_final FROM estado ORDER BY id").fetchall()


@router.get("/transiciones")
def transiciones(conn=Depends(get_conn)):
    """Relación T de transiciones permitidas entre estados."""
    return conn.execute(
        """SELECT eo.codigo AS origen, ed.codigo AS destino
             FROM transicion_estado t
             JOIN estado eo ON eo.id = t.estado_origen_id
             JOIN estado ed ON ed.id = t.estado_destino_id
            ORDER BY t.estado_origen_id, t.estado_destino_id""").fetchall()


@router.get("/clasificaciones")
def clasificaciones(conn=Depends(get_conn)):
    return conn.execute(
        "SELECT id, codigo, nombre, es_asignable_beneficiario FROM clasificacion ORDER BY id").fetchall()


@router.get("/categorias")
def categorias(conn=Depends(get_conn)):
    return conn.execute("SELECT id, nombre FROM categoria_dispositivo ORDER BY id").fetchall()


@router.get("/marcas")
def marcas(conn=Depends(get_conn)):
    return conn.execute("SELECT id, nombre FROM marca ORDER BY id").fetchall()


@router.get("/centros")
def centros(conn=Depends(get_conn)):
    return conn.execute(
        """SELECT c.id, c.nombre, t.codigo AS tipo, c.capacidad_kg_periodo, c.activo
             FROM centro c JOIN tipo_centro t ON t.id = c.tipo_centro_id
            ORDER BY c.id""").fetchall()
