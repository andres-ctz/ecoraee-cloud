"""Almacenamiento de evidencias: carpeta local (desarrollo) o Amazon S3 (nube).
En AWS el acceso lo da el rol IAM de la instancia: nunca hay credenciales en el código."""
import re
import uuid
from pathlib import Path

from .config import settings

# Firmas (primeros bytes) de los tipos permitidos: se valida el contenido real, no solo la extensión.
def detectar_tipo(datos: bytes) -> str | None:
    if datos[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if datos[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if datos[:4] == b"RIFF" and datos[8:12] == b"WEBP":
        return "image/webp"
    if datos[:5] == b"%PDF-":
        return "application/pdf"
    return None


def clave_nueva(prefijo: str, nombre: str) -> str:
    limpio = re.sub(r"[^A-Za-z0-9._-]", "_", Path(nombre).name)[-80:] or "archivo"
    return f"evidencias/{prefijo}/{uuid.uuid4().hex}-{limpio}"


class LocalStorage:
    nombre = "local"

    def _ruta(self, clave: str) -> Path:
        base = Path(settings.local_storage_dir).resolve()
        ruta = (base / clave).resolve()
        if base not in ruta.parents:
            raise ValueError("Clave fuera del almacenamiento")
        return ruta

    def guardar(self, clave: str, datos: bytes, content_type: str) -> None:
        ruta = self._ruta(clave)
        ruta.parent.mkdir(parents=True, exist_ok=True)
        ruta.write_bytes(datos)

    def leer(self, clave: str) -> bytes:
        return self._ruta(clave).read_bytes()

    def url_descarga(self, clave: str, evidencia_id: int) -> str:
        return f"/evidencias/{evidencia_id}/archivo"   # se descarga con el token, desde la propia API

    def borrar(self, clave: str) -> None:
        self._ruta(clave).unlink(missing_ok=True)


class S3Storage:
    nombre = "s3"

    def __init__(self):
        import boto3  # se importa aquí para que el modo local no lo necesite
        # Sin access keys: boto3 toma las credenciales del rol de la instancia EC2.
        self.cliente = boto3.client("s3", region_name=settings.aws_region)
        self.bucket = settings.s3_bucket_evidencias

    def guardar(self, clave: str, datos: bytes, content_type: str) -> None:
        self.cliente.put_object(Bucket=self.bucket, Key=clave, Body=datos, ContentType=content_type,
                                ServerSideEncryption="AES256")

    def url_descarga(self, clave: str, evidencia_id: int) -> str:
        # URL temporal: el bucket es privado y el enlace caduca (por defecto a los 5 minutos)
        return self.cliente.generate_presigned_url(
            "get_object", Params={"Bucket": self.bucket, "Key": clave}, ExpiresIn=settings.presign_expires)

    def borrar(self, clave: str) -> None:
        self.cliente.delete_object(Bucket=self.bucket, Key=clave)


def get_storage():
    return S3Storage() if settings.storage_backend == "s3" else LocalStorage()
