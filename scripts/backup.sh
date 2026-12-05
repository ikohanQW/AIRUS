#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
configured=$(awk -F= '$1=="BACKUP_RETENTION_DAYS"{print $2}' .env | tr -d '\r')
retention=${BACKUP_RETENTION_DAYS:-${configured:-14}}
case "$retention" in ''|*[!0-9]*) exit 2 ;; esac
[ "$retention" -ge 1 ] || exit 2
directory=${BACKUP_DIR:-"$PWD/backups"}
mkdir -p "$directory"
lock="$directory/.airus-backup-lock"
mkdir "$lock" || { printf '%s\n' 'Резервное копирование уже выполняется.' >&2; exit 1; }
stamp=$(date -u +%Y%m%dT%H%M%SZ)
pending="$directory/.airus-$stamp-$$"
backup="$directory/airus-$stamp"
resume=0
cleanup() {
  if [ "$resume" = 1 ]; then docker compose start app worker >/dev/null || true; fi
  for file in postgres.dump uploads.tar.gz SHA256SUMS; do
    [ ! -f "$pending/$file" ] || rm -f "$pending/$file"
  done
  [ ! -d "$pending" ] || rmdir "$pending"
  rmdir "$lock"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
mkdir "$pending"
resume=1
docker compose stop app worker >/dev/null
docker compose exec -T postgres sh -ec 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$pending/postgres.dump"
docker compose run --rm --no-deps -T --entrypoint tar app -C /app/storage/uploads -czf - . > "$pending/uploads.tar.gz"
(cd "$pending" && sha256sum postgres.dump uploads.tar.gz > SHA256SUMS)
docker compose start app worker >/dev/null
resume=0
mv "$pending" "$backup"
find "$directory" -mindepth 1 -maxdepth 1 -type d -name 'airus-20??????T??????Z' -mtime "+$retention" -exec sh -c '
  for folder do
    rm -f "$folder/postgres.dump" "$folder/uploads.tar.gz" "$folder/SHA256SUMS"
    rmdir "$folder"
  done
' sh {} +
printf '%s\n' "$backup"
