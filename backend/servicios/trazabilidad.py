"""trazabilidad-service: núcleo del negocio. Lotes, dispositivos y su ciclo de vida, transferencias,
solicitudes de recolección y catálogos. Dueño de esas tablas (RN-02 a RN-09 viven en la base)."""
from app.fabrica import crear_app
from app.routers import catalogos, dispositivos, solicitudes, transferencias

app = crear_app("EcoRAEE · trazabilidad-service",
                [catalogos.router, dispositivos.router, transferencias.router, solicitudes.router],
                servicio="trazabilidad")
