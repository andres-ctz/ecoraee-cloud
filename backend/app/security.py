"""Hash de contraseñas (bcrypt) y tokens JWT."""
import datetime as dt

import bcrypt
import jwt

from .config import settings

ALGORITMO = "HS256"


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except ValueError:
        # Hash no válido (por ejemplo, el marcador PENDIENTE_ESTABLECER de los datos demo)
        return False


def create_token(user_id: int, rol: str) -> str:
    exp = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=settings.jwt_expire_minutes)
    return jwt.encode({"sub": str(user_id), "rol": rol, "exp": exp},
                      settings.jwt_secret, algorithm=ALGORITMO)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITMO])
