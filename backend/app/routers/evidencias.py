"""Evidencias (fotos, actas y documentos) guardadas en S3 o en almacenamiento local (RN-07)."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile

from ..config import settings
from ..db import get_conn
from ..clientes import verificar_dispositivo
from ..deps import (ADMIN, COMITE, COORDINADOR, OPERADOR, TECNICO, get_current_user, oauth2, puede_consultar,
                    require_roles)
from ..storage import clave_nueva, detectar_tipo, get_storage

router = APIRouter(tags=["Evidencias"])

# Propósitos que cada rol puede subir (RN-07: acceso según rol y propósito)
PROPOSITOS = {TECNICO: {"EVALUACION"}, OPERADOR: {"RECEPCION"}, COORDINADOR: {"TRANSFERENCIA", "CIERRE"},
              ADMIN: {"RECEPCION", "EVALUACION", "TRANSFERENCIA", "CIERRE"}}
VER_TRANSFERENCIA = (COORDINADOR, ADMIN, COMITE, OPERADOR)


@router.post("/evidencias", status_code=201)
def subir(archivo: UploadFile = File(...), proposito: str = Form(...),
          dispositivo_id: int | None = Form(None), transferencia_id: int | None = Form(None),
          conn=Depends(get_conn), user: dict = Depends(require_roles(TECNICO, OPERADOR, COORDINADOR, ADMIN)),
          token: str = Depends(oauth2)):
    proposito = proposito.upper()
    if proposito not in PROPOSITOS[user["rol"]]:
        raise HTTPException(status_code=403, detail="Tu rol no puede subir evidencias con ese propósito")
    if proposito == "TRANSFERENCIA" and transferencia_id is None:
        raise HTTPException(status_code=422, detail="La evidencia de transferencia requiere transferencia_id")
    if proposito != "TRANSFERENCIA" and dispositivo_id is None:
        raise HTTPException(status_code=422, detail="Este propósito requiere dispositivo_id")
    limite = settings.max_upload_mb * 1024 * 1024
    datos = archivo.file.read(limite + 1)
    if len(datos) > limite:
        raise HTTPException(status_code=413, detail=f"El archivo supera {settings.max_upload_mb} MB")
    tipo_mime = detectar_tipo(datos)
    if tipo_mime is None:
        raise HTTPException(status_code=415, detail="Solo se permiten imágenes JPG, PNG, WEBP o PDF")
    if proposito == "TRANSFERENCIA":
        if not conn.execute("SELECT 1 FROM transferencia WHERE id = %s", (transferencia_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Transferencia no encontrada")
        prefijo, dispositivo_id = f"transferencia-{transferencia_id}", None
    else:
        verificar_dispositivo(conn, user, token, dispositivo_id)   # lo decide trazabilidad-service
        prefijo, transferencia_id = f"dispositivo-{dispositivo_id}", None
    nombre = archivo.filename or "archivo"
    clave = clave_nueva(prefijo, nombre)
    fila = conn.execute(
        """INSERT INTO evidencia (dispositivo_id, transferencia_id, tipo, proposito, clave_s3, nombre_archivo, subida_por)
           VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id""",
        (dispositivo_id, transferencia_id, "DOCUMENTO" if tipo_mime == "application/pdf" else "FOTO",
         proposito, clave, nombre[-150:], user["id"])).fetchone()
    try:
        get_storage().guardar(clave, datos, tipo_mime)
    except Exception:
        raise HTTPException(status_code=502, detail="No se pudo guardar el archivo en el almacenamiento")
    conn.commit()
    return {"id": fila["id"], "clave": clave}


@router.get("/dispositivos/{dispositivo_id}/evidencias")
def listar(dispositivo_id: int, conn=Depends(get_conn), user: dict = Depends(puede_consultar),
           token: str = Depends(oauth2)):
    verificar_dispositivo(conn, user, token, dispositivo_id)
    return conn.execute(
        """SELECT e.id, e.tipo, e.proposito, e.nombre_archivo, e.subida_por AS subida_por_id,
                  u.nombre_completo AS subida_por, e.subida_en
             FROM evidencia e JOIN usuario u ON u.id = e.subida_por
            WHERE e.dispositivo_id = %s ORDER BY e.id""", (dispositivo_id,)).fetchall()


@router.get("/transferencias/{transferencia_id}/evidencias")
def listar_de_transferencia(transferencia_id: int, conn=Depends(get_conn),
                            user: dict = Depends(require_roles(*VER_TRANSFERENCIA))):
    """Actas de una transferencia, para verlas o descargarlas antes y después de ejecutarla."""
    if not conn.execute("SELECT 1 FROM transferencia WHERE id = %s", (transferencia_id,)).fetchone():
        raise HTTPException(status_code=404, detail="Transferencia no encontrada")
    return conn.execute(
        """SELECT e.id, e.tipo, e.proposito, e.nombre_archivo, e.subida_por AS subida_por_id,
                  u.nombre_completo AS subida_por, e.subida_en
             FROM evidencia e JOIN usuario u ON u.id = e.subida_por
            WHERE e.transferencia_id = %s ORDER BY e.id""", (transferencia_id,)).fetchall()


def _evidencia_visible(conn, user: dict, token: str, evidencia_id: int) -> dict:
    ev = conn.execute("SELECT * FROM evidencia WHERE id = %s", (evidencia_id,)).fetchone()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidencia no encontrada")
    if ev["dispositivo_id"] is not None:
        verificar_dispositivo(conn, user, token, ev["dispositivo_id"])   # un generador solo ve lo de su organización
    elif user["rol"] not in VER_TRANSFERENCIA:
        raise HTTPException(status_code=403, detail="Tu rol no puede ver esta evidencia")
    return ev


@router.get("/evidencias/{evidencia_id}/acceso")
def acceso(evidencia_id: int, conn=Depends(get_conn), user: dict = Depends(get_current_user),
           token: str = Depends(oauth2)):
    """Devuelve una URL temporal (S3) o la ruta autenticada de la API (modo local)."""
    ev = _evidencia_visible(conn, user, token, evidencia_id)
    return {"url": get_storage().url_descarga(ev["clave_s3"], evidencia_id),
            "expira_en": settings.presign_expires if settings.storage_backend == "s3" else None}


@router.get("/evidencias/{evidencia_id}/archivo")
def archivo_local(evidencia_id: int, conn=Depends(get_conn), user: dict = Depends(get_current_user),
                  token: str = Depends(oauth2)):
    if settings.storage_backend != "local":
        raise HTTPException(status_code=404, detail="Disponible solo con almacenamiento local")
    ev = _evidencia_visible(conn, user, token, evidencia_id)
    try:
        datos = get_storage().leer(ev["clave_s3"])
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="El archivo no está en el almacenamiento")
    return Response(content=datos, media_type=detectar_tipo(datos) or "application/octet-stream")


@router.delete("/evidencias/{evidencia_id}", status_code=204)
def eliminar(evidencia_id: int, conn=Depends(get_conn), user: dict = Depends(require_roles(TECNICO, OPERADOR, COORDINADOR, ADMIN)),
             token: str = Depends(oauth2)):
    ev = _evidencia_visible(conn, user, token, evidencia_id)
    if user["rol"] != ADMIN and ev["subida_por"] != user["id"]:
        raise HTTPException(status_code=403, detail="Solo quien la subió (o un administrador) puede eliminarla")
    if conn.execute("SELECT 1 FROM cierre_trazabilidad WHERE evidencia_id = %s", (evidencia_id,)).fetchone():
        raise HTTPException(status_code=409, detail="La evidencia respalda un cierre de trazabilidad y no puede eliminarse")
    conn.execute("DELETE FROM evidencia WHERE id = %s", (evidencia_id,))
    conn.commit()
    try:
        get_storage().borrar(ev["clave_s3"])
    except Exception:
        pass   # el registro ya se eliminó; un objeto huérfano no afecta la trazabilidad
