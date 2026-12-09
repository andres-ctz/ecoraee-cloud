"""Resumen público para la página principal: solo agregados, sin autenticación ni datos personales (RNF-10)."""
from fastapi import APIRouter, Depends

from ..db import get_conn
from .indicadores import SQL_TASAS, _pct

router = APIRouter(prefix="/publico", tags=["Público"])


@router.get("/resumen")
def resumen_publico(conn=Depends(get_conn)):
    """Cifras de la red para la landing. No expone usuarios, series, lotes ni organizaciones generadoras."""
    t = conn.execute(
        """SELECT (SELECT count(*) FROM dispositivo)                       AS dispositivos,
                  (SELECT coalesce(sum(peso_kg), 0) FROM dispositivo)      AS peso_kg,
                  (SELECT count(*) FROM cierre_trazabilidad)               AS cerrados,
                  (SELECT count(*) FROM organizacion)                      AS organizaciones,
                  (SELECT count(*) FROM centro WHERE activo)               AS centros_activos,
                  (SELECT count(*) FROM lote)                              AS lotes""").fetchone()

    por_estado = conn.execute(
        """SELECT e.codigo AS estado, e.nombre, count(d.id) AS cantidad, coalesce(sum(d.peso_kg), 0) AS peso_kg
             FROM estado e LEFT JOIN dispositivo d ON d.estado_id = e.id
            GROUP BY e.id ORDER BY e.id""").fetchall()

    por_clasificacion = conn.execute(
        """SELECT cl.codigo AS clasificacion, cl.nombre, count(d.id) AS cantidad
             FROM clasificacion cl LEFT JOIN dispositivo d ON d.clasificacion_id = cl.id
            GROUP BY cl.id ORDER BY cl.id""").fetchall()

    por_categoria = conn.execute(
        """SELECT c.nombre AS categoria, count(d.id) AS cantidad, coalesce(sum(d.peso_kg), 0) AS peso_kg
             FROM categoria_dispositivo c LEFT JOIN dispositivo d ON d.categoria_id = c.id
            GROUP BY c.id ORDER BY count(d.id) DESC, c.id""").fetchall()

    centros = conn.execute(
        """SELECT c.nombre, t.codigo AS tipo, t.nombre AS tipo_nombre, c.capacidad_kg_periodo
             FROM centro c JOIN tipo_centro t ON t.id = c.tipo_centro_id
            WHERE c.activo ORDER BY t.id, c.id""").fetchall()

    tasas_fila = conn.execute(SQL_TASAS).fetchone()
    base = tasas_fila["base"]
    tasas = {"base_equipos_clasificados": base,
             "reutilizacion_pct": _pct(tasas_fila["reutilizados"], base),
             "reciclaje_pct": _pct(tasas_fila["reciclados"], base),
             "disposicion_pct": _pct(tasas_fila["disposicion"], base),
             "pendiente_pct": _pct(tasas_fila["pendientes"], base)}

    # Último cálculo de flujo máximo de cada escenario, con el uso de cada arista.
    filas = conn.execute(
        """SELECT e.id AS escenario_id, e.nombre AS escenario, e.descripcion, e.unidad,
                  r.flujo_maximo, r.ejecutado_en,
                  co.nombre AS origen, cd.nombre AS destino, a.capacidad, rfa.flujo,
                  rfa.saturada, rfa.en_corte_minimo
             FROM escenario_red e
             JOIN LATERAL (SELECT id, flujo_maximo, ejecutado_en FROM resultado_flujo
                            WHERE escenario_id = e.id ORDER BY id DESC LIMIT 1) r ON TRUE
             JOIN resultado_flujo_arista rfa ON rfa.resultado_id = r.id
             JOIN arista_red a ON a.id = rfa.arista_id
             JOIN centro co ON co.id = a.centro_origen_id
             JOIN centro cd ON cd.id = a.centro_destino_id
            ORDER BY e.id, a.id""").fetchall()
    red: dict[int, dict] = {}
    for f in filas:
        esc = red.setdefault(f["escenario_id"], {
            "escenario": f["escenario"], "descripcion": f["descripcion"], "unidad": f["unidad"],
            "flujo_maximo": f["flujo_maximo"], "ejecutado_en": f["ejecutado_en"], "aristas": []})
        esc["aristas"].append({k: f[k] for k in ("origen", "destino", "capacidad", "flujo",
                                                  "saturada", "en_corte_minimo")})

    return {
        "totales": {**t, "trazabilidad_cerrada_pct": _pct(t["cerrados"], t["dispositivos"])},
        "por_estado": por_estado,
        "por_clasificacion": por_clasificacion,
        "por_categoria": por_categoria,
        "centros": centros,
        "tasas": tasas,
        "red": list(red.values()),
    }
