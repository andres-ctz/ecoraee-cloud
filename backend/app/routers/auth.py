from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm

from ..db import get_conn
from ..deps import get_current_user
from ..security import create_token, verify_password

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends(), conn=Depends(get_conn)):
    """El campo 'username' del formulario es el correo del usuario."""
    row = conn.execute(
        """SELECT u.id, u.password_hash, u.activo, r.codigo AS rol
             FROM usuario u JOIN rol r ON r.id = u.rol_id
            WHERE lower(u.email) = lower(%s)""", (form.username,)).fetchone()
    if not row or not row["activo"] or not verify_password(form.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos")
    return {"access_token": create_token(row["id"], row["rol"]),
            "token_type": "bearer", "rol": row["rol"]}


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user
