"""auth-service: inicio de sesión y emisión del JWT que usan los demás servicios."""
from app.fabrica import crear_app
from app.routers import auth

app = crear_app("EcoRAEE · auth-service", [auth.router], servicio="auth")
