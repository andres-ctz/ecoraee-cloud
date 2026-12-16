import os

import httpx
import pytest

from app.config import settings
from tests.conftest import nuevo_dispositivo, solo_en_proceso

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
PDF = b"%PDF-1.4\n" + b"0" * 64


@pytest.fixture(autouse=True)
def almacen_temporal(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "storage_backend", "local")
    monkeypatch.setattr(settings, "local_storage_dir", str(tmp_path))


def subir(client, headers, datos, nombre="foto.png", **form):
    return client.post("/evidencias", headers=headers, data=form, files={"archivo": (nombre, datos)})


def liviano():
    return nuevo_dispositivo(peso_kg=0.01)   # peso mínimo: las pruebas repetidas no agotan la capacidad mensual (RN-05)


def test_subir_ver_y_eliminar_evidencia_local(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]
    r = subir(client, h["tecnico"], PNG, proposito="EVALUACION", dispositivo_id=d)
    assert r.status_code == 201, r.text
    ev = r.json()["id"]
    lista = client.get(f"/dispositivos/{d}/evidencias", headers=h["coordinador"]).json()
    assert [e["id"] for e in lista] == [ev] and lista[0]["tipo"] == "FOTO"
    acceso = client.get(f"/evidencias/{ev}/acceso", headers=h["coordinador"]).json()
    if acceso["url"].startswith("https://"):
        # Servidor en la nube (STORAGE_BACKEND=s3): URL prefirmada de S3, se descarga sin token
        assert httpx.get(acceso["url"], timeout=30).content == PNG
    else:
        assert acceso["url"] == f"/evidencias/{ev}/archivo"
        assert client.get(acceso["url"], headers=h["coordinador"]).content == PNG
    assert client.delete(f"/evidencias/{ev}", headers=h["operador"]).status_code == 403     # no la subió él
    assert client.delete(f"/evidencias/{ev}", headers=h["tecnico"]).status_code == 204
    assert client.get(f"/evidencias/{ev}/acceso", headers=h["coordinador"]).status_code == 404


def test_rechaza_archivo_falso_y_tipo_no_permitido(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]
    assert subir(client, h["tecnico"], b"esto no es una imagen", nombre="x.png", proposito="EVALUACION", dispositivo_id=d).status_code == 415
    assert subir(client, h["tecnico"], b"MZ" + b"0" * 64, nombre="virus.exe", proposito="EVALUACION", dispositivo_id=d).status_code == 415


@solo_en_proceso
def test_limite_de_tamano(client, h, lote_recibido, monkeypatch):
    monkeypatch.setattr(settings, "max_upload_mb", 0)
    d = lote_recibido["dispositivos"][0]
    assert subir(client, h["tecnico"], PNG, proposito="EVALUACION", dispositivo_id=d).status_code == 413


def test_proposito_segun_rol(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]
    assert subir(client, h["tecnico"], PNG, proposito="CIERRE", dispositivo_id=d).status_code == 403
    assert subir(client, h["generador1"], PNG, proposito="EVALUACION", dispositivo_id=d).status_code == 403
    assert subir(client, h["operador"], PNG, proposito="RECEPCION", dispositivo_id=d).status_code == 201


def test_generador_no_ve_evidencias_de_otra_organizacion(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]                      # lote de generador1
    ev = subir(client, h["tecnico"], PNG, proposito="EVALUACION", dispositivo_id=d).json()["id"]
    assert client.get(f"/evidencias/{ev}/acceso", headers=h["generador1"]).status_code == 200
    assert client.get(f"/evidencias/{ev}/acceso", headers=h["generador2"]).status_code == 404
    assert client.get(f"/dispositivos/{d}/evidencias", headers=h["generador2"]).status_code == 404


def test_actualizar_y_eliminar_dispositivo(client, h):
    d = client.post("/dispositivos", json=liviano(), headers=h["generador1"]).json()["id"]
    r = client.patch(f"/dispositivos/{d}", json={"modelo": "Corregido", "peso_kg": 3.2}, headers=h["generador1"])
    assert r.status_code == 200 and r.json()["modelo"] == "Corregido" and float(r.json()["peso_kg"]) == 3.2
    assert client.patch(f"/dispositivos/{d}", json={}, headers=h["generador1"]).status_code == 422
    assert client.patch(f"/dispositivos/{d}", json={"modelo": "X"}, headers=h["generador2"]).status_code == 404
    assert client.delete(f"/dispositivos/{d}", headers=h["generador1"]).status_code == 204
    assert client.get(f"/dispositivos/{d}", headers=h["generador1"]).status_code == 404


def test_no_se_edita_ni_elimina_tras_la_recoleccion(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]
    assert client.patch(f"/dispositivos/{d}", json={"modelo": "X"}, headers=h["generador1"]).status_code == 409
    assert client.delete(f"/dispositivos/{d}", headers=h["generador1"]).status_code == 409


def test_no_se_elimina_equipo_con_evidencias(client, h):
    d = client.post("/dispositivos", json=liviano(), headers=h["generador1"]).json()["id"]
    assert subir(client, h["operador"], PNG, proposito="RECEPCION", dispositivo_id=d).status_code == 201
    assert client.delete(f"/dispositivos/{d}", headers=h["generador1"]).status_code == 409


def test_transferencia_atomica_con_evidencia(client, h):
    lote = client.post("/lotes", json={"dispositivos": [liviano(), liviano()]}, headers=h["generador1"]).json()
    client.post(f"/lotes/{lote['lote_id']}/recepcion", json={"centro_id": 1}, headers=h["operador"])
    ids = lote["dispositivos"]
    t = client.post("/transferencias", json={"centro_origen_id": 1, "centro_destino_id": 3, "dispositivos": ids}, headers=h["coordinador"])
    assert t.status_code == 201, t.text
    tid = t.json()["id"]
    sin = client.post(f"/transferencias/{tid}/ejecutar", headers=h["coordinador"])
    assert sin.status_code == 409 and "RN-03" in sin.json()["detail"]                    # sin evidencia
    assert subir(client, h["coordinador"], PDF, nombre="acta.pdf", proposito="TRANSFERENCIA", transferencia_id=tid).status_code == 201
    assert client.post(f"/transferencias/{tid}/ejecutar", headers=h["generador1"]).status_code == 403
    ok = client.post(f"/transferencias/{tid}/ejecutar", headers=h["coordinador"])
    assert ok.status_code == 200, ok.text
    for d in ids:
        assert client.get(f"/dispositivos/{d}", headers=h["coordinador"]).json()["centro_actual"] == "Taller de Reacondicionamiento"
    fila = next(x for x in client.get("/transferencias", headers=h["coordinador"]).json() if x["id"] == tid)
    assert fila["estado"] == "CERRADA" and fila["equipos"] == 2 and fila["evidencias"] == 1


def test_transferencia_rechaza_origen_incorrecto_y_exceso_de_capacidad(client, h):
    lote = client.post("/lotes", json={"dispositivos": [liviano()]}, headers=h["generador1"]).json()
    client.post(f"/lotes/{lote['lote_id']}/recepcion", json={"centro_id": 1}, headers=h["operador"])
    mal = client.post("/transferencias", json={"centro_origen_id": 2, "centro_destino_id": 3, "dispositivos": lote["dispositivos"]}, headers=h["coordinador"])
    assert mal.status_code == 409 and "RN-03" in mal.json()["detail"]
    pesado = client.post("/lotes", json={"dispositivos": [nuevo_dispositivo(peso_kg=99)]}, headers=h["generador1"]).json()
    client.post(f"/lotes/{pesado['lote_id']}/recepcion", json={"centro_id": 1}, headers=h["operador"])
    tid = client.post("/transferencias", json={"centro_origen_id": 1, "centro_destino_id": 3, "dispositivos": pesado["dispositivos"]}, headers=h["coordinador"]).json()["id"]
    subir(client, h["coordinador"], PDF, nombre="acta.pdf", proposito="TRANSFERENCIA", transferencia_id=tid)
    r = client.post(f"/transferencias/{tid}/ejecutar", headers=h["coordinador"])
    assert r.status_code == 409 and "RN-05" in r.json()["detail"]


def test_cierre_de_trazabilidad(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]
    client.post(f"/dispositivos/{d}/evaluacion", json={"clasificacion_id": 1}, headers=h["tecnico"])
    for e in ("REACONDICIONAMIENTO", "ASIGNADO"):
        assert client.post(f"/dispositivos/{d}/estado", json={"estado": e}, headers=h["coordinador"]).status_code == 200
    ev = subir(client, h["coordinador"], PNG, proposito="CIERRE", dispositivo_id=d).json()["id"]
    taller = client.post(f"/dispositivos/{d}/cierre", json={"centro_destino_id": 3, "evidencia_id": ev}, headers=h["coordinador"])
    assert taller.status_code == 409 and "RN-08" in taller.json()["detail"]          # el destino no es un beneficiario
    assert client.post(f"/dispositivos/{d}/cierre", json={"centro_destino_id": 6, "evidencia_id": ev}, headers=h["tecnico"]).status_code == 403
    assert client.post(f"/dispositivos/{d}/cierre", json={"centro_destino_id": 6, "evidencia_id": ev}, headers=h["coordinador"]).status_code == 200
    t = client.get(f"/dispositivos/{d}/trazabilidad", headers=h["coordinador"]).json()
    assert t["dispositivo"]["estado"] == "CERRADO" and t["cierre"]["tipo_destino"] == "REACONDICIONADO_ASIGNADO"
    assert client.delete(f"/evidencias/{ev}", headers=h["coordinador"]).status_code == 409   # respalda un cierre


def test_almacenamiento_s3_con_moto(monkeypatch):
    """S3Storage con un S3 simulado: guarda cifrado, entrega URL prefirmada y borra."""
    boto3 = pytest.importorskip("boto3")
    moto = pytest.importorskip("moto")
    for k, v in {"AWS_ACCESS_KEY_ID": "test", "AWS_SECRET_ACCESS_KEY": "test", "AWS_DEFAULT_REGION": "us-east-1"}.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(settings, "storage_backend", "s3")
    monkeypatch.setattr(settings, "s3_bucket_evidencias", "ecoraee-evidencias-test")
    from app.storage import S3Storage, get_storage
    with moto.mock_aws():
        boto3.client("s3", region_name="us-east-1").create_bucket(Bucket="ecoraee-evidencias-test")
        s3 = get_storage()
        assert isinstance(s3, S3Storage)
        s3.guardar("evidencias/x/a.png", PNG, "image/png")
        assert s3.cliente.head_object(Bucket="ecoraee-evidencias-test", Key="evidencias/x/a.png")["ServerSideEncryption"] == "AES256"
        url = s3.url_descarga("evidencias/x/a.png", 1)
        assert url.startswith("https://") and "ecoraee-evidencias-test" in url and "Signature" in url or "X-Amz-Signature" in url
        s3.borrar("evidencias/x/a.png")
        with pytest.raises(Exception):
            s3.cliente.head_object(Bucket="ecoraee-evidencias-test", Key="evidencias/x/a.png")


def test_actas_de_una_transferencia(client, h):
    lote = client.post("/lotes", json={"dispositivos": [liviano()]}, headers=h["generador1"]).json()
    client.post(f"/lotes/{lote['lote_id']}/recepcion", json={"centro_id": 1}, headers=h["operador"])
    t = client.post("/transferencias", json={"centro_origen_id": 1, "centro_destino_id": 3,
                                             "dispositivos": lote["dispositivos"]}, headers=h["coordinador"])
    tid = t.json()["id"]
    assert client.get(f"/transferencias/{tid}/evidencias", headers=h["coordinador"]).json() == []
    assert subir(client, h["coordinador"], PDF, nombre="acta.pdf", proposito="TRANSFERENCIA", transferencia_id=tid).status_code == 201
    actas = client.get(f"/transferencias/{tid}/evidencias", headers=h["coordinador"]).json()
    assert [a["nombre_archivo"] for a in actas] == ["acta.pdf"] and actas[0]["subida_por"]
    # El acta se puede abrir (vista y descarga) con su URL de acceso
    assert client.get(f"/evidencias/{actas[0]['id']}/acceso", headers=h["coordinador"]).status_code == 200
    assert client.get(f"/transferencias/{tid}/evidencias", headers=h["generador1"]).status_code == 403
    assert client.get("/transferencias/999999/evidencias", headers=h["coordinador"]).status_code == 404
