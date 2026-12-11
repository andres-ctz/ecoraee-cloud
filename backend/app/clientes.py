"""Comunicación entre servicios.

evidencias-service no es dueño de los dispositivos: antes de mostrar o guardar una evidencia
pregunta a trazabilidad-service si el usuario puede ver ese dispositivo (RN-07: un generador solo
ve los de su organización). La llamada reenvía el mismo token del usuario, así la regla se evalúa
en un solo lugar.

Si TRAZABILIDAD_URL está vacía (monolito y pruebas), la verificación se hace en el mismo proceso.
"""
import httpx
from fastapi import HTTPException

from .config import settings

TIEMPO_ESPERA_S = 5.0


def verificar_dispositivo(conn, user: dict, token: str, dispositivo_id: int) -> None:
    """No devuelve nada si el usuario puede ver el dispositivo; si no, lanza el mismo error que
    daría trazabilidad (404 si no existe o no es visible, 401/403 si el token o el rol no sirven)."""
    if not settings.trazabilidad_url:
        from .routers.dispositivos import _obtener_visible   # modo monolito: mismo proceso
        _obtener_visible(conn, user, dispositivo_id)
        return
    url = f"{settings.trazabilidad_url.rstrip('/')}/dispositivos/{dispositivo_id}"
    try:
        r = httpx.get(url, headers={"Authorization": f"Bearer {token}"}, timeout=TIEMPO_ESPERA_S)
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="El servicio de trazabilidad no está disponible; intenta de nuevo")
    if r.status_code == 200:
        return
    if r.status_code in (401, 403, 404):
        raise HTTPException(status_code=r.status_code, detail=r.json().get("detail", "Dispositivo no encontrado"))
    raise HTTPException(status_code=502, detail="Respuesta inesperada del servicio de trazabilidad")
