"""Fábrica de aplicaciones FastAPI.

La usan el monolito (app/main.py, todos los routers) y cada microservicio (servicios/*.py, solo los
routers de su dominio). Así todos comparten el mismo manejo de errores, CORS y /health.
"""
from contextlib import asynccontextmanager

import psycopg.errors as pg
from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .db import pool


@asynccontextmanager
async def lifespan(app: FastAPI):
    pool.open()
    yield
    pool.close()


def crear_app(titulo: str, routers: list[APIRouter], servicio: str = "monolito") -> FastAPI:
    app = FastAPI(title=titulo, version="0.2.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
        allow_methods=["*"],
        allow_headers=["*"],
    )
    for r in routers:
        app.include_router(r)

    @app.get("/health", tags=["Sistema"])
    def health():
        with pool.connection() as conn:
            conn.execute("SELECT 1")
        return {"status": "ok", "servicio": servicio}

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

    # Concurrencia: otra operación tiene bloqueado el mismo registro. La transacción ya se revirtió
    # completa, así que es seguro volver a intentarlo.
    @app.exception_handler(pg.DeadlockDetected)        # 40P01 interbloqueo
    @app.exception_handler(pg.LockNotAvailable)        # 55P03 lock_timeout
    @app.exception_handler(pg.SerializationFailure)    # 40001
    async def concurrencia(_: Request, exc: pg.Error):
        return JSONResponse(status_code=409, content={
            "detail": "Otra operación está modificando este registro en este momento. "
                      "No se guardó ningún cambio; vuelve a intentarlo en unos segundos."})

    return app
