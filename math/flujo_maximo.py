"""Flujo máximo y corte mínimo (Edmonds-Karp) para la red de EcoRAEE Cloud.

Modelo: grafo dirigido G = (V, E) con capacidades c(u, v) >= 0. Varias fuentes y varios
sumideros se reducen a uno solo agregando una súper-fuente y un súper-sumidero.
Restricciones del flujo: 0 <= f(u,v) <= c(u,v) y conservación en los nodos intermedios.
Complejidad: O(V * E^2). Acepta int, float o Decimal.
"""
from collections import deque

_S, _T = "__super_fuente__", "__super_sumidero__"


def fuentes_y_sumideros(aristas):
    """Fuentes: nodos sin aristas de entrada. Sumideros: nodos sin aristas de salida."""
    origenes = {u for u, _, _ in aristas}
    destinos = {v for _, v, _ in aristas}
    return sorted(origenes - destinos, key=str), sorted(destinos - origenes, key=str)


def edmonds_karp(aristas, fuentes, sumideros):
    """aristas: lista de (origen, destino, capacidad) sin pares repetidos.
    Devuelve el flujo máximo, el flujo por arista (en el mismo orden) y el corte mínimo."""
    residual, vecinos = {}, {}

    def agregar(u, v, c):
        residual[(u, v)] = residual.get((u, v), 0) + c
        residual.setdefault((v, u), 0)
        vecinos.setdefault(u, set()).add(v)
        vecinos.setdefault(v, set()).add(u)

    for u, v, c in aristas:
        agregar(u, v, c)
    infinito = sum(c for _, _, c in aristas) + 1
    for s in fuentes:
        agregar(_S, s, infinito)
    for t in sumideros:
        agregar(t, _T, infinito)

    total = 0
    while True:
        padre, cola = {_S: None}, deque([_S])
        while cola and _T not in padre:          # BFS: camino aumentante más corto
            u = cola.popleft()
            for v in sorted(vecinos.get(u, ()), key=str):
                if v not in padre and residual[(u, v)] > 0:
                    padre[v] = u
                    cola.append(v)
        if _T not in padre:
            break
        camino, v = [], _T
        while v != _S:
            camino.append((padre[v], v))
            v = padre[v]
        cuello = min(residual[e] for e in camino)
        for u, v in camino:
            residual[(u, v)] -= cuello
            residual[(v, u)] += cuello
        total += cuello

    alcanzables = set(padre)   # lado de la fuente en el último recorrido (sin camino a T)
    detalle, corte = [], []
    for u, v, c in aristas:
        f = max(0, c - residual[(u, v)])
        en_corte = c > 0 and u in alcanzables and v not in alcanzables
        detalle.append({"origen": u, "destino": v, "capacidad": c, "flujo": f,
                        "saturada": c > 0 and f >= c, "en_corte_minimo": en_corte})
        if en_corte:
            corte.append((u, v))
    return {"flujo_maximo": total, "aristas": detalle, "corte_minimo": corte,
            "capacidad_corte": sum(a["capacidad"] for a in detalle if a["en_corte_minimo"])}
