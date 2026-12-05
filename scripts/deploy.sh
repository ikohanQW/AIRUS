#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
test -s .env || { printf '%s\n' 'Создайте .env из .env.example.' >&2; exit 1; }
grep -Eq '^POSTGRES_PASSWORD=[a-fA-F0-9]{32,}$' .env || { printf '%s\n' 'Укажите случайный шестнадцатеричный пароль PostgreSQL (от 32 символов).' >&2; exit 1; }
if grep -Eq '^AIRUS_DOMAIN=([[:space:]]*|airus\.example)$' .env; then
  printf '%s\n' 'Укажите ваш домен в AIRUS_DOMAIN.' >&2
  exit 1
fi
docker compose config --quiet
docker compose build migrate app worker
docker compose up -d --wait --wait-timeout 180
