#!/usr/bin/env sh
# Backup diário do banco e dos documentos enviados no admin.
# Uso (na raiz do repositório, no servidor):  ./deploy/backup.sh
# Agende no cron:  0 3 * * * cd /opt/pced && ./deploy/backup.sh >> /var/log/pced-backup.log 2>&1
#
# Guarda os últimos 14 dias em ./backups. Se BACKUP_S3_URI estiver definida
# (ex.: s3://meu-bucket/pced), envia também ao S3 (precisa do AWS CLI configurado).
set -eu

COMPOSE="docker compose -f docker-compose.prod.yml"
DEST="${BACKUP_DIR:-./backups}"
STAMP="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DEST"

# Banco: formato custom do pg_dump (restaure com pg_restore)
$COMPOSE exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$DEST/db_$STAMP.dump"

# Documentos enviados pelo admin (volume media)
$COMPOSE exec -T backend tar -C /app -czf - media > "$DEST/media_$STAMP.tar.gz"

if [ -n "${BACKUP_S3_URI:-}" ]; then
  aws s3 cp "$DEST/db_$STAMP.dump" "$BACKUP_S3_URI/"
  aws s3 cp "$DEST/media_$STAMP.tar.gz" "$BACKUP_S3_URI/"
fi

find "$DEST" -type f -mtime +14 -delete
echo "Backup concluído: $DEST (db_$STAMP.dump, media_$STAMP.tar.gz)"
