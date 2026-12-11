"""EcoRAEE Cloud - API monolítica (FastAPI): todos los routers en un solo proceso.

Sigue siendo la forma más simple de desarrollar y de correr las pruebas. En Docker Compose la
misma base de código se despliega como microservicios: ver backend/servicios/ y
docs/arquitectura_microservicios.md.
"""
from .fabrica import crear_app
from .routers import (auth, catalogos, dispositivos, evidencias, indicadores, publico, red, solicitudes,
                      transferencias)

app = crear_app("EcoRAEE Cloud API", [
    auth.router, catalogos.router, dispositivos.router, indicadores.router, red.router,
    evidencias.router, transferencias.router, publico.router, solicitudes.router,
])
