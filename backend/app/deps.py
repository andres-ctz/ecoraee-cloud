"""Dependencias de autenticación y autorización por rol (RNF-03, CP-01)."""
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from .db import get_conn
from .security import decode_token

oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/login")

# Códigos de rol (tabla rol)
GENERADOR = "GENERADOR"
OPERADOR = "OPERADOR_CENTRO"
TECNICO = "TECNICO_EVALUADOR"
COORDINADOR = "COORDINADOR_LOGISTICO"
REACONDICIONADOR = "REACONDICIONADOR"
BENEFICIARIA = "ENTIDAD_BENEFICIARIA"
ADMIN = "ADMINISTRADOR"
COMITE = "COMITE_ARQUITECTURA"


def get_current_user(token: str = Depends(oauth2), conn=Depends(get_conn)) -> dict:
    error = HTTPException(status_code=401, detail="Credenciales inválidas",
                          headers={"WWW-Authenticate": "Bearer"})
    try:
        user_id = int(decode_token(token)["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise error
    user = conn.execute(
        """SELECT u.id, u.nombre_completo, u.email, u.organizacion_id, u.activo, r.codigo AS rol
             FROM usuario u JOIN rol r ON r.id = u.rol_id
            WHERE u.id = %s""", (user_id,)).fetchone()
    if not user or not user["activo"]:
        raise error
    # Permite que los triggers de auditoría sepan quién hizo el cambio (vale solo para esta transacción)
    conn.execute("SELECT set_config('app.usuario_id', %s, true)", (str(user_id),))
    return user


def require_roles(*roles: str):
    """Dependencia que deja pasar solo a los roles indicados."""
    def checker(user: dict = Depends(get_current_user)) -> dict:
        if user["rol"] not in roles:
            raise HTTPException(status_code=403,
                                detail="Tu rol no tiene permiso para esta operación")
        return user
    return checker


# Quién puede consultar dispositivos (la entidad beneficiaria tendrá su propia vista más adelante).
# Vive aquí porque lo usan dos servicios: trazabilidad y evidencias.
puede_consultar = require_roles(GENERADOR, OPERADOR, TECNICO, COORDINADOR, REACONDICIONADOR, ADMIN, COMITE)
