"""EcoRAEE Cloud - API (FastAPI)."""
from contextlib import asynccontextmanager

import psycopg.errors as pg
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .db import pool
from .routers import (auth, catalogos, dispositivos, evidencias, indicadores, publico, red, solicitudes,
                      transferencias)


@asynccontextmanager
async def lifespan(app: FastAPI):
    pool.open()
    yield
    pool.close()


app = FastAPI(title="EcoRAEE Cloud API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(catalogos.router)
app.include_router(dispositivos.router)
app.include_router(indicadores.router)
app.include_router(red.router)
app.include_router(evidencias.router)
app.include_router(transferencias.router)
app.include_router(publico.router)
app.include_router(solicitudes.router)


@app.get("/health", tags=["Sistema"])
def health():
    with pool.connection() as conn:
        conn.execute("SELECT 1")
    return {"status": "ok"}


# Errores de la base de datos -> respuestas HTTP claras (en lugar de un 500 genérico)
@app.exception_handler(pg.RaiseException)
async def regla_de_negocio(_: Request, exc: pg.RaiseException):
    # Mensajes lanzados por funciones/triggers del esquema (p. ej. transición no permitida)
    return JSONResponse(status_code=409, content={"detail": exc.diag.message_primary})


@app.exception_handler(pg.UniqueViolation)
async def duplicado(_: Request, exc: pg.UniqueViolation):
    return JSONResponse(status_code=409, content={"detail": "Registro duplicado (ya existe)"})


@app.exception_handler(pg.ForeignKeyViolation)
async def referencia(_: Request, exc: pg.ForeignKeyViolation):
    return JSONResponse(status_code=422, content={"detail": "Referencia a un registro que no existe"})


@app.exception_handler(pg.CheckViolation)
async def restriccion(_: Request, exc: pg.CheckViolation):
    return JSONResponse(status_code=422, content={"detail": "Dato fuera de las restricciones permitidas"})
