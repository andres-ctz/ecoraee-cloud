"""Dashboard de indicadores (RF-INT-05): desglose por categoría, centro, destino, tasas y cuellos de botella."""
from fastapi import APIRouter, Depends

from ..db import get_conn
from ..deps import ADMIN, COMITE, COORDINADOR, OPERADOR, TECNICO, require_roles

router = APIRouter(prefix="/indicadores", tags=["Indicadores"])

# Mismos roles que /indicadores/resumen
puede_ver = require_roles(ADMIN, COORDINADOR, OPERADOR, TECNICO, COMITE)

# Ruta de tratamiento de cada equipo clasificado. Se decide por el cierre (si existe) o por el estado actual:
#   REUTILIZACION: cierre REACONDICIONADO_ASIGNADO, o estado REACONDICIONAMIENTO / ASIGNADO
#   RECICLAJE:     cierre RECICLADO,                o estado RECICLAJE / VALORIZADO
#   DISPOSICION:   cierre DISPOSICION,              o estado DISPOSICION
#   PENDIENTE:     clasificado pero aún sin ruta (estado EVALUADO)
SQL_TASAS = """
SELECT count(*) AS base,
       count(*) FILTER (WHERE ruta = 'REUTILIZACION') AS reutilizados,
       count(*) FILTER (WHERE ruta = 'RECICLAJE')     AS reciclados,
       count(*) FILTER (WHERE ruta = 'DISPOSICION')   AS disposicion,
       count(*) FILTER (WHERE ruta = 'PENDIENTE')     AS pendientes
  FROM (SELECT CASE
                 WHEN ct.tipo_destino = 'REACONDICIONADO_ASIGNADO'
                      OR e.codigo IN ('REACONDICIONAMIENTO', 'ASIGNADO') THEN 'REUTILIZACION'
                 WHEN ct.tipo_destino = 'RECICLADO'
                      OR e.codigo IN ('RECICLAJE', 'VALORIZADO')         THEN 'RECICLAJE'
                 WHEN ct.tipo_destino = 'DISPOSICION'
                      OR e.codigo = 'DISPOSICION'                       THEN 'DISPOSICION'
                 ELSE 'PENDIENTE' END AS ruta
          FROM dispositivo d
          JOIN estado e ON e.id = d.estado_id
          LEFT JOIN cierre_trazabilidad ct ON ct.dispositivo_id = d.id
         WHERE d.clasificacion_id IS NOT NULL) t
"""


def _pct(parte: int, total: int) -> float:
    return round(100 * parte / total, 1) if total else 0.0


@router.get("/detalle")
def detalle(conn=Depends(get_conn), _: dict = Depends(puede_ver)):
    # a) Por categoría: LEFT JOIN para que aparezcan todas; la suma de "cantidad" es el total de dispositivos.
    por_categoria = conn.execute(
        """SELECT c.id, c.nombre AS categoria, count(d.id) AS cantidad,
                  coalesce(sum(d.peso_kg), 0) AS peso_kg
             FROM categoria_dispositivo c LEFT JOIN dispositivo d ON d.categoria_id = c.id
            GROUP BY c.id, c.nombre ORDER BY c.id""").fetchall()

    # b) Por centro: carga actual = equipos ubicados en el centro que aún no cierran su trazabilidad.
    #    capacidad_utilizada_pct = 100 * peso_kg / capacidad_kg_periodo (NULL si la capacidad es 0).
    #    Nunca es negativa: peso_kg > 0 y capacidad_kg_periodo >= 0 por restricciones del esquema.
    por_centro = conn.execute(
        """SELECT c.id, c.nombre AS centro, t.codigo AS tipo, c.activo, c.capacidad_kg_periodo,
                  count(d.id) AS cantidad, coalesce(sum(d.peso_kg), 0) AS peso_kg,
                  CASE WHEN c.capacidad_kg_periodo > 0
                       THEN round(100 * coalesce(sum(d.peso_kg), 0) / c.capacidad_kg_periodo, 1)
                  END AS capacidad_utilizada_pct
             FROM centro c
             JOIN tipo_centro t ON t.id = c.tipo_centro_id
             LEFT JOIN dispositivo d ON d.centro_actual_id = c.id
                   AND d.estado_id <> (SELECT id FROM estado WHERE codigo = 'CERRADO')
            GROUP BY c.id, t.codigo ORDER BY c.id""").fetchall()

    # c) Cierres de trazabilidad por tipo de destino (los tres valores del CHECK, aunque estén en cero).
    por_destino = conn.execute(
        """SELECT v.tipo_destino, count(ct.dispositivo_id) AS cantidad, coalesce(sum(d.peso_kg), 0) AS peso_kg
             FROM (VALUES (1, 'REACONDICIONADO_ASIGNADO'), (2, 'RECICLADO'), (3, 'DISPOSICION')) AS v(orden, tipo_destino)
             LEFT JOIN cierre_trazabilidad ct ON ct.tipo_destino = v.tipo_destino
             LEFT JOIN dispositivo d ON d.id = ct.dispositivo_id
            GROUP BY v.orden, v.tipo_destino ORDER BY v.orden""").fetchall()

    # d) Tasas sobre los equipos con clasificación técnica (N = equipos con clasificacion_id no nulo):
    #    reutilizacion_pct = 100 * reutilizados / N,  reciclaje_pct = 100 * reciclados / N,
    #    disposicion_pct = 100 * en_disposicion / N,  pendiente_pct = 100 * sin_ruta / N.
    #    La ruta de cada equipo se define en SQL_TASAS; las cuatro categorías son excluyentes y suman N.
    t = conn.execute(SQL_TASAS).fetchone()
    tasas = {
        "base_equipos_clasificados": t["base"],
        "reutilizados_reacondicionados": t["reutilizados"], "reutilizacion_pct": _pct(t["reutilizados"], t["base"]),
        "reciclados": t["reciclados"], "reciclaje_pct": _pct(t["reciclados"], t["base"]),
        "en_disposicion": t["disposicion"], "disposicion_pct": _pct(t["disposicion"], t["base"]),
        "pendientes": t["pendientes"], "pendiente_pct": _pct(t["pendientes"], t["base"]),
    }

    # e) Red: último resultado_flujo de cada escenario que tenga cálculos, con el detalle por arista.
    filas = conn.execute(
        """SELECT e.id AS escenario_id, e.nombre AS escenario, e.unidad,
                  r.id AS resultado_id, r.flujo_maximo, r.ejecutado_en,
                  co.nombre AS origen, cd.nombre AS destino, a.capacidad, rfa.flujo,
                  CASE WHEN a.capacidad > 0 THEN round(100 * rfa.flujo / a.capacidad, 1) ELSE 0 END AS uso_pct,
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
            "escenario_id": f["escenario_id"], "escenario": f["escenario"], "unidad": f["unidad"],
            "resultado_id": f["resultado_id"], "flujo_maximo": f["flujo_maximo"],
            "ejecutado_en": f["ejecutado_en"], "capacidad_corte_minimo": 0, "aristas": []})
        esc["aristas"].append({k: f[k] for k in ("origen", "destino", "capacidad", "flujo", "uso_pct",
                                                  "saturada", "en_corte_minimo")})
        if f["en_corte_minimo"]:
            esc["capacidad_corte_minimo"] += f["capacidad"]
    sin_calculo = conn.execute(
        """SELECT e.id AS escenario_id, e.nombre AS escenario FROM escenario_red e
            WHERE NOT EXISTS (SELECT 1 FROM resultado_flujo r WHERE r.escenario_id = e.id)
            ORDER BY e.id""").fetchall()

    return {"por_categoria": por_categoria, "por_centro": por_centro, "por_destino": por_destino,
            "tasas": tasas, "red": list(red.values()), "escenarios_sin_calculo": sin_calculo}
