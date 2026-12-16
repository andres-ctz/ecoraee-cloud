# Imagen de una sola ejecución: carga los scripts de database/init/ en Amazon RDS.
# Corre como tarea de ECS dentro de la VPC (RDS no es público). Se construye desde la raíz:
#   docker build -f infrastructure/db-init/Dockerfile -t ecoraee-db-init .
FROM public.ecr.aws/docker/library/postgres:16-alpine
COPY database/init/*.sql /sql/
COPY infrastructure/db-init/inicializar.sh /usr/local/bin/inicializar.sh
RUN chmod 755 /usr/local/bin/inicializar.sh
USER postgres
# La conexión llega por variables PGHOST, PGPORT, PGDATABASE, PGUSER y PGPASSWORD (secreto)
ENTRYPOINT ["/usr/local/bin/inicializar.sh"]
