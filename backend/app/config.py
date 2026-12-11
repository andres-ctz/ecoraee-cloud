"""Configuración leída desde variables de entorno o desde el archivo .env de la raíz."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Busca el .env de la raíz del repo (si corres uvicorn desde /backend) o uno local.
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "ecoraee"
    db_user: str = "ecoraee_admin"
    db_password: str          # obligatorio: sin valor por defecto
    jwt_secret: str           # obligatorio: sin valor por defecto
    jwt_expire_minutes: int = 60
    cors_origins: str = "http://localhost:5173"
    # Evidencias: "local" (carpeta, para desarrollo) o "s3" (nube; usa el rol IAM de la instancia, sin llaves)
    storage_backend: str = "local"
    s3_bucket_evidencias: str = ""
    aws_region: str = "us-east-1"
    local_storage_dir: str = "almacen_local"
    max_upload_mb: int = 5
    presign_expires: int = 300
    # Microservicios: URL interna de trazabilidad-service (p. ej. http://trazabilidad:8000).
    # Vacía = modo monolito (evidencias consulta los dispositivos en el mismo proceso).
    trazabilidad_url: str = ""

    @property
    def dsn(self) -> str:
        return (f"host={self.db_host} port={self.db_port} dbname={self.db_name} "
                f"user={self.db_user} password={self.db_password}")


settings = Settings()
