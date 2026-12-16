"""Prueba de rendimiento repetible con carga controlada (RNF-01).

Mide la latencia (p50, p95, máximo) y la tasa de errores de las operaciones críticas de la API,
primero de forma secuencial y luego con varios clientes concurrentes. Solo usa la biblioteca
estándar.

Uso (con la API levantada):
    DEMO_PASSWORD='...' python -m scripts.medir_rendimiento [URL_API] [repeticiones] [clientes]
    DEMO_PASSWORD='...' python -m scripts.medir_rendimiento http://localhost:8000 50 10

Objetivo definido por el equipo para el entorno de prueba: p95 < 500 ms y 0 % de errores.
"""
import json
import os
import platform
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

OBJETIVO_P95_MS = 500


def pedir(api, metodo, ruta, token=None, form=None):
    datos, cab = None, {}
    if form is not None:
        datos = urllib.parse.urlencode(form).encode()
        cab["Content-Type"] = "application/x-www-form-urlencoded"
    if token:
        cab["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(api + ruta, data=datos, headers=cab, method=metodo)
    inicio = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            cuerpo, codigo = r.read(), r.status
    except urllib.error.HTTPError as e:
        cuerpo, codigo = e.read(), e.code
    except (urllib.error.URLError, OSError):
        # Sin respuesta (conexión cortada o tiempo agotado): cuenta como error, no detiene la medición
        cuerpo, codigo = b"", 599
    return (time.perf_counter() - inicio) * 1000, codigo, cuerpo


def percentil(valores, p):
    orden = sorted(valores)
    k = (len(orden) - 1) * p / 100
    f, c = int(k), min(int(k) + 1, len(orden) - 1)
    return orden[f] + (orden[c] - orden[f]) * (k - f)


def main():
    api = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
    reps = int(sys.argv[2]) if len(sys.argv) > 2 else 50
    clientes = int(sys.argv[3]) if len(sys.argv) > 3 else 10
    clave = os.environ.get("DEMO_PASSWORD")
    if not clave:
        sys.exit("Define DEMO_PASSWORD con la contraseña de los usuarios demo")

    _, codigo, cuerpo = pedir(api, "POST", "/auth/login", form={"username": "coordinador1@demo.local", "password": clave})
    if codigo != 200:
        sys.exit(f"No se pudo iniciar sesión ({codigo})")
    token = json.loads(cuerpo)["access_token"]
    _, _, cuerpo = pedir(api, "GET", "/dispositivos?limit=1", token)
    disp = json.loads(cuerpo)[0]["id"]

    operaciones = [
        ("Iniciar sesión", "POST", "/auth/login", None, {"username": "operador1@demo.local", "password": clave}),
        ("Listar dispositivos", "GET", "/dispositivos?limit=50", token, None),
        ("Trazabilidad de un equipo", "GET", f"/dispositivos/{disp}/trazabilidad", token, None),
        ("Listar lotes", "GET", "/lotes", token, None),
        ("Indicadores (resumen)", "GET", "/indicadores/resumen", token, None),
        ("Indicadores (detalle)", "GET", "/indicadores/detalle", token, None),
        ("Resumen público", "GET", "/publico/resumen", None, None),
        ("Flujo máximo (escenario 1)", "POST", "/red/escenarios/1/flujo", token, None),
    ]

    print("# Rendimiento de la API (RNF-01)")
    print(f"Fecha: {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC · API: {api} · {platform.system()} {platform.machine()} · "
          f"Python {platform.python_version()}")
    print(f"Carga: {reps} peticiones secuenciales por operación, luego {clientes} clientes concurrentes × {reps} peticiones")
    print(f"Objetivo: p95 < {OBJETIVO_P95_MS} ms y 0 % de errores\n")

    cumple = True
    for modo, hilos in (("secuencial", 1), (f"{clientes} concurrentes", clientes)):
        print(f"## Modo {modo}\n")
        print("| Operación | n | p50 (ms) | p95 (ms) | máx (ms) | errores | cumple |")
        print("|---|---:|---:|---:|---:|---:|:-:|")
        for nombre, metodo, ruta, tok, form in operaciones:
            n = reps if nombre != "Flujo máximo (escenario 1)" else max(5, reps // 5)  # escribe un resultado por llamada
            with ThreadPoolExecutor(max_workers=hilos) as ex:
                res = list(ex.map(lambda _: pedir(api, metodo, ruta, tok, form), range(n)))
            tiempos = [t for t, _, _ in res]
            errores = sum(1 for _, c, _ in res if c >= 400)
            p95 = percentil(tiempos, 95)
            ok = p95 < OBJETIVO_P95_MS and errores == 0
            cumple &= ok
            print(f"| {nombre} | {n} | {statistics.median(tiempos):.1f} | {p95:.1f} | {max(tiempos):.1f} | "
                  f"{errores} ({errores / n:.0%}) | {'sí' if ok else 'NO'} |")
        print()
    print("Resultado:", "todas las operaciones cumplen el objetivo" if cumple else "hay operaciones fuera del objetivo")
    sys.exit(0 if cumple else 1)


if __name__ == "__main__":
    main()
