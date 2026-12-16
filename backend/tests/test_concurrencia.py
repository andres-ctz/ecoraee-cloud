"""Concurrencia en la API: una fila bloqueada por otra transacción devuelve 409 y no deja cambios."""
import time

import psycopg
import pytest

from app.config import settings
from app.db import LOCK_TIMEOUT_MS
from tests.conftest import nuevo_dispositivo


def test_registro_bloqueado_es_409_y_se_puede_reintentar(client, h):
    d = client.post("/dispositivos", json=nuevo_dispositivo(), headers=h["generador1"]).json()["id"]

    # Otra sesión (por ejemplo, un operador en otra pantalla) bloquea el equipo y no confirma.
    # Necesita conexión directa a la base: contra la nube (RDS privado) no hay acceso y se omite.
    try:
        otra = psycopg.connect(settings.dsn, connect_timeout=5)
    except psycopg.OperationalError:
        pytest.skip("la base no es accesible directamente desde aquí (p. ej. RDS privado en AWS)")
    with otra:
        otra.execute("SELECT id FROM dispositivo WHERE id = %s FOR UPDATE", (d,))

        inicio = time.monotonic()
        r = client.patch(f"/dispositivos/{d}", json={"modelo": "Bloqueado"}, headers=h["generador1"])
        espera = time.monotonic() - inicio

        assert r.status_code == 409, r.text
        assert "vuelve a intentarlo" in r.json()["detail"]
        # Esperó el lock_timeout y no quedó colgada.
        assert LOCK_TIMEOUT_MS / 1000 - 0.5 <= espera < LOCK_TIMEOUT_MS / 1000 + 5
        otra.rollback()

    # Liberado el bloqueo, el reintento funciona y el intento fallido no dejó rastro.
    assert client.get(f"/dispositivos/{d}", headers=h["generador1"]).json()["modelo"] == "Prueba"
    r = client.patch(f"/dispositivos/{d}", json={"modelo": "Reintento"}, headers=h["generador1"])
    assert r.status_code == 200 and r.json()["modelo"] == "Reintento"
