import pytest
from flujo_maximo import edmonds_karp, fuentes_y_sumideros

# Red de EcoRAEE (escenario base), con nombres cortos
BASE = [("Norte", "Taller", 40), ("Norte", "Recic", 60), ("Sur", "Taller", 30), ("Sur", "Recic", 50),
        ("Sur", "Disp", 20), ("Taller", "Fund", 35), ("Taller", "Esc", 25), ("Recic", "Disp", 25)]


def conservacion_y_capacidad(res, aristas, fuentes, sumideros):
    neto = {}
    for a in res["aristas"]:
        assert 0 <= a["flujo"] <= a["capacidad"]
        neto[a["origen"]] = neto.get(a["origen"], 0) - a["flujo"]
        neto[a["destino"]] = neto.get(a["destino"], 0) + a["flujo"]
    for nodo, valor in neto.items():
        if nodo not in fuentes and nodo not in sumideros:
            assert valor == 0, f"no se conserva el flujo en {nodo}"


def test_red_pequena_calculada_a_mano():
    # s->a 3, s->b 2, a->t 2, b->t 3. Caminos s-a-t (2) y s-b-t (2): flujo 4; corte {a->t, s->b} = 4
    red = [("s", "a", 3), ("s", "b", 2), ("a", "t", 2), ("b", "t", 3)]
    r = edmonds_karp(red, ["s"], ["t"])
    assert r["flujo_maximo"] == 4 and r["capacidad_corte"] == 4
    assert sorted(r["corte_minimo"]) == [("a", "t"), ("s", "b")]


def test_ejemplo_clasico_cormen_23():
    red = [("s", "v1", 16), ("s", "v2", 13), ("v1", "v3", 12), ("v2", "v1", 4), ("v2", "v4", 14),
           ("v3", "v2", 9), ("v3", "t", 20), ("v4", "v3", 7), ("v4", "t", 4)]
    r = edmonds_karp(red, ["s"], ["t"])
    assert r["flujo_maximo"] == 23 == r["capacidad_corte"]
    conservacion_y_capacidad(r, red, ["s"], ["t"])


def test_sin_camino_flujo_cero():
    assert edmonds_karp([("a", "b", 5), ("c", "d", 5)], ["a"], ["d"])["flujo_maximo"] == 0


def test_escenario_base_multiples_fuentes_y_sumideros():
    fuentes, sumideros = fuentes_y_sumideros(BASE)
    assert fuentes == ["Norte", "Sur"] and sumideros == ["Disp", "Esc", "Fund"]
    r = edmonds_karp(BASE, fuentes, sumideros)
    assert r["flujo_maximo"] == 105 == r["capacidad_corte"]
    # Cuellos de botella: salidas del taller, reciclaje->disposición y acopio sur->disposición
    assert sorted(r["corte_minimo"]) == [("Recic", "Disp"), ("Sur", "Disp"), ("Taller", "Esc"), ("Taller", "Fund")]
    conservacion_y_capacidad(r, BASE, fuentes, sumideros)


def test_escenario_ampliado_y_falla_del_taller():
    ampliado = [(u, v, {"Fund": 50, "Esc": 40}.get(v, c) if u == "Taller" else (60 if (u, v) == ("Recic", "Disp") else c))
                for u, v, c in BASE]
    f, s = fuentes_y_sumideros(ampliado)
    assert edmonds_karp(ampliado, f, s)["flujo_maximo"] == 150
    falla = [a for a in BASE if "Taller" not in a[:2]]
    f, s = fuentes_y_sumideros(falla)
    assert edmonds_karp(falla, f, s)["flujo_maximo"] == 45


def test_dataset_csv_de_escenarios():
    """El dataset exportado de la base reproduce los resultados de la API (RF-MD-05)."""
    from comparar_escenarios import cargar, comparar
    escenarios, _ = cargar()
    res = comparar(escenarios)
    assert [r["flujo_maximo"] for r in res.values()] == [105, 150, 45]
    for nombre, r in res.items():
        assert r["capacidad_corte"] == r["flujo_maximo"], nombre   # teorema flujo máximo = corte mínimo
        f, s = fuentes_y_sumideros(escenarios[nombre])
        conservacion_y_capacidad(r, escenarios[nombre], f, s)
