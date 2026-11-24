import os

from tests.conftest import nuevo_dispositivo

# IDs de clasificación (catálogo): 1 reutilizable, 2 reparable, 3 reciclable, 4 no recuperable


def test_login_correcto_e_incorrecto(client):
    ok = client.post("/auth/login", data={"username": "admin@demo.local", "password": os.environ["DEMO_PASSWORD"]})
    assert ok.status_code == 200 and ok.json()["rol"] == "ADMINISTRADOR"
    mal = client.post("/auth/login", data={"username": "admin@demo.local", "password": "incorrecta-123"})
    assert mal.status_code == 401


def test_sin_token_es_401(client):
    assert client.get("/dispositivos").status_code == 401
    assert client.get("/catalogos/estados").status_code == 401


def test_cp01_acceso_por_rol(client, h):
    # Un generador no puede evaluar (RN-02) ni cambiar estados de tratamiento
    assert client.post("/dispositivos/12/evaluacion", json={"clasificacion_id": 1}, headers=h["generador1"]).status_code == 403
    assert client.post("/dispositivos/1/estado", json={"estado": "RECICLAJE"}, headers=h["generador1"]).status_code == 403
    # La entidad beneficiaria aún no tiene acceso al listado general
    assert client.get("/dispositivos", headers=h["beneficiario"]).status_code == 403
    # Ni el administrador puede evaluar: solo el técnico (RN-02)
    assert client.post("/dispositivos/12/evaluacion", json={"clasificacion_id": 1}, headers=h["admin"]).status_code == 403
    # El técnico sí puede consultar
    assert client.get("/dispositivos", headers=h["tecnico"]).status_code == 200


def test_cp02_registro_y_duplicado(client, h):
    d = nuevo_dispositivo()
    assert client.post("/dispositivos", json=d, headers=h["generador1"]).status_code == 201
    dup = client.post("/dispositivos", json=d, headers=h["generador1"])
    assert dup.status_code == 409


def test_peso_invalido_es_422(client, h):
    r = client.post("/dispositivos", json=nuevo_dispositivo(peso_kg=0), headers=h["generador1"])
    assert r.status_code == 422


def test_ciclo_completo_hasta_asignado(client, h, lote_recibido):
    ids = lote_recibido["dispositivos"]
    d = ids[0]
    r = client.post(f"/dispositivos/{d}/evaluacion", json={"clasificacion_id": 1, "observaciones": "ok"}, headers=h["tecnico"])
    assert r.status_code == 201, r.text
    for estado in ("REACONDICIONAMIENTO", "ASIGNADO"):
        r = client.post(f"/dispositivos/{d}/estado", json={"estado": estado}, headers=h["coordinador"])
        assert r.status_code == 200, r.text
    t = client.get(f"/dispositivos/{d}/trazabilidad", headers=h["coordinador"]).json()
    secuencia = [x["estado_nuevo"] for x in t["historial"]]
    assert secuencia == ["REGISTRADO", "RECOLECTADO", "EVALUADO", "REACONDICIONAMIENTO", "ASIGNADO"]
    assert t["dispositivo"]["estado"] == "ASIGNADO"
    assert len(t["evaluaciones"]) == 1


def test_cp03_transicion_invalida(client, h):
    d = client.post("/dispositivos", json=nuevo_dispositivo(), headers=h["generador1"]).json()["id"]
    r = client.post(f"/dispositivos/{d}/estado", json={"estado": "REACONDICIONAMIENTO"}, headers=h["coordinador"])
    assert r.status_code == 409 and "Transición no permitida" in r.json()["detail"]


def test_no_se_puede_evaluar_antes_de_recibir(client, h):
    d = client.post("/dispositivos", json=nuevo_dispositivo(), headers=h["generador1"]).json()["id"]
    r = client.post(f"/dispositivos/{d}/evaluacion", json={"clasificacion_id": 1}, headers=h["tecnico"])
    assert r.status_code == 409


def test_rn04_no_recuperable_no_se_asigna(client, h, lote_recibido):
    d = lote_recibido["dispositivos"][0]
    client.post(f"/dispositivos/{d}/evaluacion", json={"clasificacion_id": 4}, headers=h["tecnico"])
    r = client.post(f"/dispositivos/{d}/estado", json={"estado": "ASIGNADO"}, headers=h["coordinador"])
    assert r.status_code == 409 and "RN-04" in r.json()["detail"]


def test_cierre_no_se_hace_desde_el_endpoint_generico(client, h):
    r = client.post("/dispositivos/1/estado", json={"estado": "CERRADO"}, headers=h["coordinador"])
    assert r.status_code == 422


def test_recepcion_dos_veces_es_conflicto(client, h, lote_recibido):
    r = client.post(f"/lotes/{lote_recibido['lote_id']}/recepcion", json={"centro_id": 1}, headers=h["operador"])
    assert r.status_code == 409


def test_recepcion_exige_centro_de_acopio(client, h):
    lote = client.post("/lotes", json={"dispositivos": [nuevo_dispositivo()]}, headers=h["generador1"]).json()
    # El centro 3 es el taller de reacondicionamiento, no un acopio
    r = client.post(f"/lotes/{lote['lote_id']}/recepcion", json={"centro_id": 3}, headers=h["operador"])
    assert r.status_code == 422


def test_generador_solo_ve_lo_suyo(client, h):
    org1 = client.get("/auth/me", headers=h["generador1"]).json()["organizacion_id"]
    lista = client.get("/dispositivos?limit=200", headers=h["generador1"]).json()
    assert lista and all(x["organizacion_generadora_id"] == org1 for x in lista)
    # El dispositivo 7 pertenece a Ciencias (generador2): para generador1 no existe
    assert client.get("/dispositivos/7", headers=h["generador1"]).status_code == 404
    assert client.get("/dispositivos/7", headers=h["generador2"]).status_code == 200


def test_indicadores_resumen(client, h):
    r = client.get("/indicadores/resumen", headers=h["coordinador"])
    assert r.status_code == 200
    assert r.json()["total_dispositivos"] >= 15
    assert client.get("/indicadores/resumen", headers=h["generador1"]).status_code == 403


def test_flujo_maximo_por_escenario(client, h):
    esc = {e["nombre"]: e["id"] for e in client.get("/red/escenarios", headers=h["coordinador"]).json()}
    assert "Escenario base" in esc
    esperado = {"Escenario base": 105, "Escenario ampliado": 150, "Falla del taller": 45}
    for nombre, valor in esperado.items():
        if nombre not in esc:   # los escenarios adicionales vienen en 05_escenarios.sql
            continue
        r = client.post(f"/red/escenarios/{esc[nombre]}/flujo", headers=h["coordinador"])
        assert r.status_code == 200, r.text
        assert float(r.json()["flujo_maximo"]) == valor == float(r.json()["capacidad_corte_minimo"])
    assert client.post(f"/red/escenarios/{esc['Escenario base']}/flujo", headers=h["generador1"]).status_code == 403
