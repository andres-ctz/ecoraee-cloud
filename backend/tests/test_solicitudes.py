"""Solicitudes de recolección o entrega (caso de uso 6.2, regla RN-09)."""
from datetime import datetime, timedelta, timezone

from tests.conftest import nuevo_dispositivo

ACOPIO_NORTE, ACOPIO_SUR, TALLER = 1, 2, 3


def _lote(client, h):
    r = client.post("/lotes", json={"dispositivos": [nuevo_dispositivo(), nuevo_dispositivo()]}, headers=h["generador1"])
    assert r.status_code == 201, r.text
    return r.json()["lote_id"]


def _solicitar(client, h, lote_id, tipo="RECOLECCION", centro=ACOPIO_NORTE, quien="generador1"):
    return client.post("/solicitudes", json={"lote_id": lote_id, "tipo": tipo, "centro_destino_id": centro},
                       headers=h[quien])


def test_crear_listar_y_permisos(client, h):
    lote = _lote(client, h)
    r = _solicitar(client, h, lote)
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["estado"] == "PENDIENTE" and s["equipos"] == 2 and s["lote_id"] == lote

    # Solo el generador dueño del lote (o un administrador) solicita; los demás roles no
    assert _solicitar(client, h, lote, quien="generador2").status_code == 404
    assert _solicitar(client, h, lote, quien="tecnico").status_code == 403

    # Cada generador ve solo las solicitudes de su organización
    assert any(x["id"] == s["id"] for x in client.get("/solicitudes", headers=h["generador1"]).json())
    assert all(x["id"] != s["id"] for x in client.get("/solicitudes", headers=h["generador2"]).json())
    assert client.get("/solicitudes?estado=PENDIENTE", headers=h["operador"]).status_code == 200
    assert client.get("/solicitudes?estado=OTRO", headers=h["operador"]).status_code == 422
    assert client.get("/solicitudes", headers=h["beneficiario"]).status_code == 403


def test_reglas_rn09_al_crear(client, h):
    lote = _lote(client, h)
    r = _solicitar(client, h, lote, centro=TALLER)
    assert r.status_code == 409 and "RN-09" in r.json()["detail"]   # el destino debe ser un acopio
    assert _solicitar(client, h, lote).status_code == 201
    r = _solicitar(client, h, lote, tipo="ENTREGA")
    assert r.status_code == 409 and "solicitud activa" in r.json()["detail"]


def test_programar_recibir_y_estados_finales(client, h):
    lote = _lote(client, h)
    sid = _solicitar(client, h, lote).json()["id"]
    manana = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()

    assert client.post(f"/solicitudes/{sid}/programar", json={"fecha_programada": manana},
                       headers=h["generador1"]).status_code == 403
    r = client.post(f"/solicitudes/{sid}/programar", json={"fecha_programada": manana}, headers=h["operador"])
    assert r.status_code == 200 and r.json()["estado"] == "PROGRAMADA" and r.json()["fecha_programada"]

    # Recibir el lote cierra su solicitud activa
    assert client.post(f"/lotes/{lote}/recepcion", json={"centro_id": ACOPIO_NORTE}, headers=h["operador"]).status_code == 201
    recibidas = client.get("/solicitudes?estado=RECIBIDA", headers=h["operador"]).json()
    assert any(x["id"] == sid for x in recibidas)

    r = client.post(f"/solicitudes/{sid}/cancelar", json={}, headers=h["operador"])
    assert r.status_code == 409 and "no admite cambios" in r.json()["detail"]
    r = _solicitar(client, h, lote)
    assert r.status_code == 409 and "ya fue recibido" in r.json()["detail"]


def test_cancelar_libera_el_lote(client, h):
    lote = _lote(client, h)
    sid = _solicitar(client, h, lote, tipo="ENTREGA", centro=ACOPIO_SUR).json()["id"]
    r = client.post(f"/solicitudes/{sid}/cancelar", json={"motivo": "Cambio de planes"}, headers=h["generador1"])
    assert r.status_code == 200 and r.json()["estado"] == "CANCELADA"
    assert "Cambio de planes" in r.json()["observaciones"]
    # Tras cancelar se puede volver a solicitar, y la recepción no toca la cancelada
    assert _solicitar(client, h, lote).status_code == 201
    assert client.post(f"/lotes/{lote}/recepcion", json={"centro_id": ACOPIO_NORTE}, headers=h["operador"]).status_code == 201
