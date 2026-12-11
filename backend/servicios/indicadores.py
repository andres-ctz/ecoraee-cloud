"""indicadores-service: reportes de solo lectura (dashboard y resumen público sin autenticación)."""
from app.fabrica import crear_app
from app.routers import indicadores, publico

app = crear_app("EcoRAEE · indicadores-service", [indicadores.router, publico.router], servicio="indicadores")
