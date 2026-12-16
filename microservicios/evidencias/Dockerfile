# evidencias-service: fotos y actas en S3; consulta a trazabilidad por HTTP.
# La imagen lleva solo el código de este servicio más el núcleo común (conexión, JWT, errores).
# Se construye desde la raíz del repositorio:
#   docker build -f microservicios/evidencias/Dockerfile -t ecoraee/evidencias .
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv/backend

# Parches de seguridad del sistema base (openssl, glibc, ...)
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 ecoraee

COPY backend/requirements-servicio.txt .
RUN pip install --no-cache-dir -r requirements-servicio.txt

# Núcleo común
COPY backend/app/__init__.py backend/app/config.py backend/app/db.py backend/app/deps.py backend/app/fabrica.py backend/app/security.py backend/app/clientes.py backend/app/storage.py app/
# Código propio del servicio
COPY backend/app/routers/__init__.py backend/app/routers/evidencias.py app/routers/
COPY backend/servicios/__init__.py backend/servicios/evidencias.py servicios/
# Carpeta para el modo local (en AWS se usa S3)
RUN mkdir -p almacen_local && chown 10001:10001 almacen_local

USER ecoraee
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"
CMD ["uvicorn", "servicios.evidencias:app", "--host", "0.0.0.0", "--port", "8000"]
