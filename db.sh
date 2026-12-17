#!/bin/sh
set -eu
cd "$(dirname "$0")"
dir="$PWD/.local"
mkdir -p -m 700 "$dir"
export PGDATA="$dir/data" PGHOST="$dir" PGPORT=55438 PGUSER="$(id -un)" PGDATABASE=avalon
if [ "${1:-}" = stop ]; then exec pg_ctl stop -m fast; fi
if [ ! -e "$PGDATA/PG_VERSION" ]; then
  initdb --auth-local=peer --auth-host=reject --encoding=UTF8 --locale=C >/dev/null
  printf "listen_addresses = ''\nunix_socket_directories = '%s'\nport = 55438\n" "$dir" >> "$PGDATA/postgresql.conf"
fi
pg_ctl status >/dev/null || pg_ctl -l "$dir/postgres.log" start
if [ "$(psql -XAt -d postgres -c "select 1 from pg_database where datname='avalon'")" != 1 ]; then createdb avalon; fi
psql -X -v ON_ERROR_STOP=1 -f migration.sql
