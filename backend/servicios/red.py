"""red-service: escenarios de la red y flujo máximo / corte mínimo (Edmonds-Karp de /math)."""
from app.fabrica import crear_app
from app.routers import red

app = crear_app("EcoRAEE · red-service", [red.router], servicio="red")
