"""Pruebas de la API contra la base local (la de Docker con los datos demo).

Requisitos: base levantada, contraseñas demo establecidas y DEMO_PASSWORD definida
con esa misma contraseña:   DEMO_PASSWORD='...' pytest -v
Las pruebas crean sus propios lotes/dispositivos (series únicas) y no tocan los datos demo.
"""
import os
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app


# Con API_URL las pruebas van por HTTP a un servidor real (p. ej. el gateway de los microservicios:
# API_URL=http://localhost:8000). Sin ella, la app monolítica corre en el mismo proceso.
API_URL = os.getenv("API_URL", "")
solo_en_proceso = pytest.mark.skipif(bool(API_URL), reason="cambia la configuración en el proceso de la app")


@pytest.fixture(scope="session")
def client():
    if not os.getenv("DEMO_PASSWORD"):
        pytest.exit("Define DEMO_PASSWORD con la contraseña de los usuarios demo", returncode=2)
    if API_URL:
        with httpx.Client(base_url=API_URL, timeout=30) as c:
            yield c
        return
    with TestClient(app) as c:
        yield c


def _login(client, email):
    r = client.post("/auth/login", data={"username": email, "password": os.environ["DEMO_PASSWORD"]})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def h(client):
    """Cabeceras de autenticación por rol."""
    return {
        "generador1": _login(client, "generador1@demo.local"),
        "generador2": _login(client, "generador2@demo.local"),
        "operador": _login(client, "operador1@demo.local"),
        "tecnico": _login(client, "tecnico1@demo.local"),
        "coordinador": _login(client, "coordinador1@demo.local"),
        "admin": _login(client, "admin@demo.local"),
        "beneficiario": _login(client, "beneficiario1@demo.local"),
    }


def nuevo_dispositivo(**extra):
    d = {"numero_serie": f"T-{uuid.uuid4().hex[:12]}", "categoria_id": 1, "marca_id": 1,
         "modelo": "Prueba", "peso_kg": 2.5}
    d.update(extra)
    return d


@pytest.fixture()
def lote_recibido(client, h):
    """Un lote con 2 dispositivos, ya recibido en Acopio Campus Norte (id 1)."""
    r = client.post("/lotes", json={"dispositivos": [nuevo_dispositivo(), nuevo_dispositivo()]},
                    headers=h["generador1"])
    assert r.status_code == 201, r.text
    lote = r.json()
    r = client.post(f"/lotes/{lote['lote_id']}/recepcion", json={"centro_id": 1}, headers=h["operador"])
    assert r.status_code == 201, r.text
    return lote
