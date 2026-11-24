"""Establece la contraseña de los usuarios demo (@demo.local).

Uso (desde /backend, con el entorno virtual activo):
    DEMO_PASSWORD='una-clave-de-desarrollo' python -m scripts.set_demo_passwords
Si no defines DEMO_PASSWORD, la pide por teclado. La contraseña NO se guarda en el repositorio.
"""
import getpass
import os
import sys

import psycopg

from app.config import settings
from app.security import hash_password


def main() -> None:
    password = os.getenv("DEMO_PASSWORD") or getpass.getpass("Contraseña para los usuarios demo: ")
    if len(password) < 8:
        sys.exit("Usa al menos 8 caracteres.")
    with psycopg.connect(settings.dsn) as conn:
        n = conn.execute("UPDATE usuario SET password_hash = %s WHERE email LIKE %s",
                         (hash_password(password), "%@demo.local")).rowcount
    print(f"Contraseña actualizada en {n} usuarios demo.")


if __name__ == "__main__":
    main()
