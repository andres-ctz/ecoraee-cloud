# Imagen única para los cinco microservicios de EcoRAEE. La variable SERVICIO elige cuál arranca:
#   auth | trazabilidad | evidencias | red | indicadores
# Se construye desde la raíz del repositorio (necesita backend/ y math/):
#   docker build -f backend/Dockerfile -t ecoraee-api .
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv/backend

# Parches de seguridad del sistema base (openssl, glibc, ...): el escaneo de ECR los detecta
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/*

COPY backend/requirements-servicio.txt .
RUN pip install --no-cache-dir -r requirements-servicio.txt

# El router de red importa el algoritmo desde ../math (ver app/routers/red.py)
COPY math/flujo_maximo.py /srv/math/flujo_maximo.py
COPY backend/app app
COPY backend/servicios servicios
# Utilidades de administración (p. ej. scripts.set_demo_passwords, como tarea única en ECS)
COPY backend/scripts scripts

# Usuario sin privilegios; la carpeta de evidencias locales queda escribible para él
RUN useradd --create-home --uid 10001 ecoraee \
    && mkdir -p almacen_local && chown ecoraee:ecoraee almacen_local
USER ecoraee

ENV SERVICIO=trazabilidad
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"
CMD ["sh", "-c", "exec uvicorn servicios.${SERVICIO}:app --host 0.0.0.0 --port 8000"]
