"""Modelos de entrada (validación de datos de las peticiones)."""
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class DispositivoIn(BaseModel):
    numero_serie: str | None = Field(default=None, max_length=80)
    categoria_id: int
    marca_id: int
    modelo: str | None = Field(default=None, max_length=80)
    peso_kg: Decimal = Field(gt=0, max_digits=8, decimal_places=2)
    lote_id: int | None = None
    organizacion_generadora_id: int | None = None  # los generadores usan siempre la suya


class LoteIn(BaseModel):
    organizacion_generadora_id: int | None = None
    dispositivos: list[DispositivoIn] = Field(min_length=1, max_length=200)


class RecepcionIn(BaseModel):
    centro_id: int
    observaciones: str | None = None


class EvaluacionIn(BaseModel):
    clasificacion_id: int
    observaciones: str | None = None


class CambioEstadoIn(BaseModel):
    estado: str
    nota: str | None = None


class DispositivoUpdate(BaseModel):
    numero_serie: str | None = Field(default=None, max_length=80)
    categoria_id: int | None = None
    marca_id: int | None = None
    modelo: str | None = Field(default=None, max_length=80)
    peso_kg: Decimal | None = Field(default=None, gt=0, max_digits=8, decimal_places=2)


class TransferenciaIn(BaseModel):
    centro_origen_id: int
    centro_destino_id: int
    dispositivos: list[int] = Field(min_length=1, max_length=200)


class CierreIn(BaseModel):
    centro_destino_id: int
    evidencia_id: int


class SolicitudIn(BaseModel):
    lote_id: int
    tipo: Literal["RECOLECCION", "ENTREGA"]  # el centro recoge el lote / el generador lo lleva al centro
    centro_destino_id: int
    observaciones: str | None = Field(default=None, max_length=500)


class ProgramarSolicitudIn(BaseModel):
    fecha_programada: datetime


class CancelarSolicitudIn(BaseModel):
    motivo: str | None = Field(default=None, max_length=300)
