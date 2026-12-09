"""Comparación de escenarios de la red (RF-MD-05) sin necesitar la base de datos.

Lee math/datos/escenarios.csv (exportado de las tablas escenario_red y arista_red),
ejecuta Edmonds-Karp en cada escenario y escribe math/resultados/comparacion_escenarios.md.
Uso, desde la raíz del repositorio:   python3 math/comparar_escenarios.py
"""
import csv
from collections import OrderedDict
from pathlib import Path

from flujo_maximo import edmonds_karp, fuentes_y_sumideros

AQUI = Path(__file__).resolve().parent


def cargar(ruta=AQUI / "datos" / "escenarios.csv"):
    escenarios, nombres = OrderedDict(), {}
    with open(ruta, encoding="utf-8") as f:
        for fila in csv.DictReader(f):
            u, v = int(fila["origen_id"]), int(fila["destino_id"])
            nombres[u], nombres[v] = fila["origen"], fila["destino"]
            escenarios.setdefault(fila["escenario"], []).append((u, v, float(fila["capacidad_kg_mes"])))
    return escenarios, nombres


def comparar(escenarios):
    resultados = OrderedDict()
    for nombre, aristas in escenarios.items():
        fuentes, sumideros = fuentes_y_sumideros(aristas)
        resultados[nombre] = edmonds_karp(aristas, fuentes, sumideros)
    return resultados


def informe(resultados, nombres):
    n = lambda x: nombres.get(x, str(x))
    base = next(iter(resultados.values()))["flujo_maximo"]
    lineas = ["# Comparación de escenarios (generado por `math/comparar_escenarios.py`)", "",
              "| Escenario | Flujo máximo (kg/mes) | Variación vs. base | Capacidad del corte mínimo | Aristas saturadas |",
              "|---|---:|---:|---:|---:|"]
    for nombre, r in resultados.items():
        sat = sum(a["saturada"] for a in r["aristas"])
        var = (r["flujo_maximo"] - base) / base * 100 if base else 0
        lineas.append(f"| {nombre} | {r['flujo_maximo']:.0f} | {var:+.1f} % | {r['capacidad_corte']:.0f} | {sat} de {len(r['aristas'])} |")
    for nombre, r in resultados.items():
        lineas += ["", f"## {nombre}", "", "| Arista | Flujo / capacidad | Uso | Saturada | En corte mínimo |", "|---|---:|---:|:-:|:-:|"]
        for a in r["aristas"]:
            uso = a["flujo"] / a["capacidad"] * 100 if a["capacidad"] else 0
            lineas.append(f"| {n(a['origen'])} → {n(a['destino'])} | {a['flujo']:.0f} / {a['capacidad']:.0f} | {uso:.0f} % | "
                          f"{'sí' if a['saturada'] else ''} | {'sí' if a['en_corte_minimo'] else ''} |")
        corte = ", ".join(f"{n(u)} → {n(v)}" for u, v in r["corte_minimo"])
        lineas += ["", f"Corte mínimo: {corte} (capacidad {r['capacidad_corte']:.0f} = flujo máximo {r['flujo_maximo']:.0f})."]
    return "\n".join(lineas) + "\n"


if __name__ == "__main__":
    escenarios, nombres = cargar()
    texto = informe(comparar(escenarios), nombres)
    salida = AQUI / "resultados" / "comparacion_escenarios.md"
    salida.parent.mkdir(exist_ok=True)
    salida.write_text(texto, encoding="utf-8")
    print(texto)
