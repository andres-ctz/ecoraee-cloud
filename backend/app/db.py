"""Pool de conexiones a PostgreSQL (psycopg 3, SQL explícito)."""
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from .config import settings

# Máximo que una petición espera por una fila bloqueada por otra transacción. Pasado ese tiempo,
# PostgreSQL cancela la sentencia (55P03) y la API responde 409 para que el usuario reintente,
# en lugar de dejar la petición colgada.
LOCK_TIMEOUT_MS = 3000

pool = ConnectionPool(
    conninfo=settings.dsn,
    min_size=1,
    max_size=10,
    kwargs={"row_factory": dict_row, "options": f"-c lock_timeout={LOCK_TIMEOUT_MS}"},
    open=False,  # se abre en el arranque de la app (ver main.py)
)


def get_conn():
    """Una conexión por petición. Si ocurre una excepción se hace rollback automático;
    los endpoints que escriben llaman a conn.commit() de forma explícita al terminar."""
    with pool.connection() as conn:
        yield conn
