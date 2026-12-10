"""evidencias-service: archivos de respaldo (fotos, actas) en almacenamiento local o S3.
Consulta a trazabilidad-service por HTTP si el usuario puede ver el dispositivo (TRAZABILIDAD_URL)."""
from app.fabrica import crear_app
from app.routers import evidencias

app = crear_app("EcoRAEE · evidencias-service", [evidencias.router], servicio="evidencias")
