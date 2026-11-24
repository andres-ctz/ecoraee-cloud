"""Pruebas de GET /indicadores/detalle (dashboard RF-INT-05)."""
import pytest

from tests.conftest import _login

DETALLE = "/indicadores/detalle"


@pytest.fixture(scope="module")
def detalle(client, h):
    r = client.get(DETALLE, headers=h["coordinador"])
    assert r.status_code == 200, r.text
    return r.json()


def test_permisos_por_rol(client, h):
    assert client.get(DETALLE).status_code == 401
    # Los mismos roles que /indicadores/resumen
    for rol in ("admin", "coordinador", "operador", "tecnico"):
        assert client.get(DETALLE, headers=h[rol]).status_code == 200, rol
    assert client.get(DETALLE, headers=_login(client, "comite@demo.local")).status_code == 200
    for rol in ("generador1", "beneficiario"):
        assert client.get(DETALLE, headers=h[rol]).status_code == 403, rol
    assert client.get(DETALLE, headers=_login(client, "reacondicionador1@demo.local")).status_code == 403


def test_estructura_de_la_respuesta(detalle):
    assert set(detalle) >= {"por_categoria", "por_centro", "por_destino", "tasas", "red", "escenarios_sin_calculo"}
    assert detalle["por_categoria"] and all({"categoria", "cantidad", "peso_kg"} <= set(x) for x in detalle["por_categoria"])
    assert detalle["por_centro"] and all(
        {"centro", "cantidad", "peso_kg", "capacidad_kg_periodo", "capacidad_utilizada_pct"} <= set(x)
        for x in detalle["por_centro"])
    assert [x["tipo_destino"] for x in detalle["por_destino"]] == ["REACONDICIONADO_ASIGNADO", "RECICLADO", "DISPOSICION"]
    t = detalle["tasas"]
    for k in ("base_equipos_clasificados", "reutilizacion_pct", "reciclaje_pct", "disposicion_pct", "pendiente_pct"):
        assert k in t
    # Las cuatro rutas son excluyentes: los conteos suman la base y los porcentajes ~100
    assert t["reutilizados_reacondicionados"] + t["reciclados"] + t["en_disposicion"] + t["pendientes"] == t["base_equipos_clasificados"]
    if t["base_equipos_clasificados"]:
        suma = t["reutilizacion_pct"] + t["reciclaje_pct"] + t["disposicion_pct"] + t["pendiente_pct"]
        assert abs(suma - 100) <= 0.3
    for esc in detalle["red"]:
        assert {"escenario_id", "escenario", "flujo_maximo", "aristas"} <= set(esc) and esc["aristas"]
        for a in esc["aristas"]:
            assert {"origen", "destino", "capacidad", "flujo", "uso_pct", "saturada", "en_corte_minimo"} <= set(a)


def test_totales_por_categoria_suman_el_total(client, h):
    d = client.get(DETALLE, headers=h["admin"]).json()
    resumen = client.get("/indicadores/resumen", headers=h["admin"]).json()
    assert sum(x["cantidad"] for x in d["por_categoria"]) == resumen["total_dispositivos"]
    assert sum(x["cantidad"] for x in d["por_destino"]) == resumen["trazabilidad_cerrada"]


def test_capacidad_utilizada_nunca_es_negativa(detalle):
    for c in detalle["por_centro"]:
        assert c["cantidad"] >= 0 and float(c["peso_kg"]) >= 0
        pct = c["capacidad_utilizada_pct"]
        assert pct is None or float(pct) >= 0, c


def test_red_usa_el_ultimo_calculo_y_marca_el_corte(client, h):
    esc = {e["nombre"]: e["id"] for e in client.get("/red/escenarios", headers=h["coordinador"]).json()}
    calc = client.post(f"/red/escenarios/{esc['Escenario base']}/flujo", headers=h["coordinador"]).json()
    d = client.get(DETALLE, headers=h["operador"]).json()
    base = next(e for e in d["red"] if e["escenario_id"] == esc["Escenario base"])
    assert base["resultado_id"] == calc["resultado_id"]
    assert float(base["flujo_maximo"]) == 105 == float(base["capacidad_corte_minimo"])
    corte = [a for a in base["aristas"] if a["en_corte_minimo"]]
    assert corte and all(a["saturada"] for a in corte)   # toda arista del corte mínimo va saturada
    assert all(0 <= float(a["uso_pct"]) <= 100 for a in base["aristas"])
    assert esc["Escenario base"] not in [e["escenario_id"] for e in d["escenarios_sin_calculo"]]
