"""Red de centros y análisis de flujo máximo / corte mínimo (Matemáticas Discretas)."""
import sys
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from ..db import get_conn
from ..deps import ADMIN, COMITE, COORDINADOR, require_roles

# El algoritmo vive en /math (carpeta del repositorio); se importa por ruta para no chocar con el módulo "math".
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "math"))
import flujo_maximo as fm  # noqa: E402

router = APIRouter(prefix="/red", tags=["Red de flujo"])
puede_ver = require_roles(COORDINADOR, ADMIN, COMITE)


@router.get("/escenarios")
def escenarios(conn=Depends(get_conn), _: dict = Depends(puede_ver)):
    return conn.execute(
        """SELECT e.id, e.nombre, e.descripcion, e.unidad, e.periodo,
                  (SELECT count(*) FROM arista_red a WHERE a.escenario_id = e.id) AS aristas,
                  r.flujo_maximo AS ultimo_flujo_maximo, r.ejecutado_en AS ultimo_calculo
             FROM escenario_red e
             LEFT JOIN LATERAL (SELECT flujo_maximo, ejecutado_en FROM resultado_flujo
                                 WHERE escenario_id = e.id ORDER BY id DESC LIMIT 1) r ON TRUE
            ORDER BY e.id""").fetchall()


@router.post("/escenarios/{escenario_id}/flujo")
def calcular_flujo(escenario_id: int, conn=Depends(get_conn), user: dict = Depends(puede_ver)):
    """Lee nodos, aristas y capacidades desde la base, ejecuta Edmonds-Karp y guarda el resultado (RF-INT-04)."""
    esc = conn.execute("SELECT id, nombre, unidad FROM escenario_red WHERE id = %s", (escenario_id,)).fetchone()
    if not esc:
        raise HTTPException(status_code=404, detail="Escenario no encontrado")
    filas = conn.execute(
        """SELECT a.id, a.centro_origen_id AS o, a.centro_destino_id AS d, a.capacidad AS c,
                  co.nombre AS nombre_o, cd.nombre AS nombre_d
             FROM arista_red a JOIN centro co ON co.id = a.centro_origen_id
                               JOIN centro cd ON cd.id = a.centro_destino_id
            WHERE a.escenario_id = %s ORDER BY a.id""", (escenario_id,)).fetchall()
    aristas = [(f["o"], f["d"], f["c"]) for f in filas]
    fuentes, sumideros = fm.fuentes_y_sumideros(aristas)
    if not fuentes or not sumideros:
        raise HTTPException(status_code=422, detail="La red necesita al menos una fuente y un sumidero")
    res = fm.edmonds_karp(aristas, fuentes, sumideros)

    nombres = {f["o"]: f["nombre_o"] for f in filas} | {f["d"]: f["nombre_d"] for f in filas}
    r = conn.execute(
        """INSERT INTO resultado_flujo (escenario_id, algoritmo, flujo_maximo, ejecutado_por)
           VALUES (%s, 'Edmonds-Karp', %s, %s) RETURNING id""",
        (escenario_id, res["flujo_maximo"], user["id"])).fetchone()
    salida = []
    for fila, a in zip(filas, res["aristas"]):
        conn.execute(
            """INSERT INTO resultado_flujo_arista (resultado_id, arista_id, flujo, saturada, en_corte_minimo)
               VALUES (%s, %s, %s, %s, %s)""",
            (r["id"], fila["id"], a["flujo"], a["saturada"], a["en_corte_minimo"]))
        salida.append({"origen": fila["nombre_o"], "destino": fila["nombre_d"], "capacidad": a["capacidad"],
                       "flujo": a["flujo"], "uso_pct": round(100 * a["flujo"] / a["capacidad"], 1) if a["capacidad"] else 0,
                       "saturada": a["saturada"], "en_corte_minimo": a["en_corte_minimo"]})
    conn.commit()
    return {"escenario": esc["nombre"], "unidad": esc["unidad"], "resultado_id": r["id"],
            "flujo_maximo": res["flujo_maximo"], "capacidad_corte_minimo": res["capacidad_corte"],
            "fuentes": [nombres[x] for x in fuentes], "sumideros": [nombres[x] for x in sumideros],
            "aristas": salida}
