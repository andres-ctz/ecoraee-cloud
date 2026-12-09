"""Pruebas de GET /publico/resumen (cifras de la página principal)."""
PUBLICO = "/publico/resumen"


def test_es_publico_y_solo_agregados(client):
    r = client.get(PUBLICO)            # sin cabecera Authorization
    assert r.status_code == 200, r.text
    texto = r.text.lower()
    # Nunca expone usuarios, correos ni números de serie (RNF-10)
    for prohibido in ("@demo.local", "numero_serie", "correo", "password", "usuario"):
        assert prohibido not in texto, prohibido


def test_totales_coinciden_con_indicadores(client, h):
    pub = client.get(PUBLICO).json()
    priv = client.get("/indicadores/resumen", headers=h["coordinador"]).json()
    t = pub["totales"]
    assert t["dispositivos"] == priv["total_dispositivos"]
    assert t["cerrados"] == priv["trazabilidad_cerrada"]
    assert sum(e["cantidad"] for e in pub["por_estado"]) == t["dispositivos"]
    assert sum(c["cantidad"] for c in pub["por_categoria"]) == t["dispositivos"]
    assert 0 <= t["trazabilidad_cerrada_pct"] <= 100


def test_tasas_y_red(client):
    pub = client.get(PUBLICO).json()
    tasas = pub["tasas"]
    if tasas["base_equipos_clasificados"]:
        suma = tasas["reutilizacion_pct"] + tasas["reciclaje_pct"] + tasas["disposicion_pct"] + tasas["pendiente_pct"]
        assert abs(suma - 100) < 0.5
    for esc in pub["red"]:
        assert esc["aristas"]
        assert all(float(a["flujo"]) <= float(a["capacidad"]) for a in esc["aristas"])   # RN-05
