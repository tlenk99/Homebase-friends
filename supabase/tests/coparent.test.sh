#!/usr/bin/env bash
# Tests coparent.sql on a throwaway PostgreSQL 16 server: schema.sql, solo.sql, then coparent.sql twice, then every
# rule as each kind of person. Touches nothing but its own temporary folders and the server it starts.
# Usage: ./coparent.test.sh        (PGBIN and PGTEST_DIR can be set; as root it runs the server as "postgres")
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; SQL="$HERE/.."
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
BASE="${PGTEST_DIR:-${TMPDIR:-/tmp}}"; mkdir -p "$BASE"
W="$(mktemp -d "$BASE/coparent.XXXXXX")"
SOCK="$(mktemp -d /tmp/cp-sock.XXXXXX)"   # socket paths must be short
DB="$W/db"
as() { if [ "$(id -u)" = 0 ]; then setpriv --reuid=postgres --regid=postgres --init-groups "$@"; else "$@"; fi; }
if [ "$(id -u)" = 0 ]; then
  chown postgres "$W" "$SOCK"
  as test -x "$W" 2>/dev/null || DB="$SOCK/db"   # the folder above may be closed to that user
fi
finish() { cd /; if [ -f "$DB/postmaster.pid" ]; then as "$PGBIN/pg_ctl" -D "$DB" -m immediate stop >/dev/null 2>&1 || true; fi; rm -rf "$W" "$SOCK"; }
trap finish EXIT
cd /
as "$PGBIN/initdb" -D "$DB" -U boot --auth=trust -E UTF8 --locale=C >/dev/null
as "$PGBIN/pg_ctl" -D "$DB" -l "$DB/log" -w -o "-k $SOCK -c listen_addresses='' -c fsync=off -c max_connections=30" start >/dev/null
boot() { "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$SOCK" -U boot -d postgres "$@"; }
run() { PGOPTIONS='-c client_min_messages=warning' "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$SOCK" -U postgres -d postgres "$@"; }

# ---------- what Supabase provides ----------
boot >/dev/null <<'SQL'
create role postgres login bypassrls createrole;         -- like Supabase: powerful, but not a superuser
create role anon; create role authenticated; create role service_role bypassrls;
grant anon, authenticated, service_role to postgres;
alter database postgres set search_path = "$user", public, extensions;
alter schema public owner to postgres;
create schema extensions; create extension pgcrypto schema extensions; grant usage on schema extensions to public;
create schema auth; create schema vault; create schema storage; create schema cron; create schema net;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(), last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid $$;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(v text, n text) returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, v) returning id $$;
create function vault.update_secret(i uuid, v text) returns void language sql as $$ update vault.secrets set secret = v where id = i $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
create table cron.job (jobname text, schedule text, command text); create table cron.job_run_details (end_time timestamptz);
create function cron.schedule(n text, s text, c text) returns void language sql as $$ insert into cron.job values (n, s, c) $$;
create function cron.unschedule(n text) returns void language sql as $$ delete from cron.job where jobname = n $$;
create table net.sent (id serial, body jsonb);
create function net.http_post(url text, timeout_milliseconds int, headers jsonb, body jsonb) returns bigint language sql as $$ insert into net.sent (body) values (body); select 1::bigint $$;
grant usage on schema auth, vault, storage, cron, net to postgres; grant usage on schema auth, storage to anon, authenticated, service_role;
grant all on all tables in schema auth, vault, storage, cron, net to postgres; grant all on all sequences in schema net to postgres;
grant select, insert, update, delete on storage.objects to authenticated;
alter table storage.objects owner to postgres;
create publication supabase_realtime; alter publication supabase_realtime owner to postgres; grant create on database postgres to postgres;
-- Supabase opens every new table and function to these roles unless a migration takes it back
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
SQL

# ---------- the real files (only the two extensions this server doesn't have are left out) ----------
grep -v '^create extension' "$SQL/schema.sql" > "$W/schema.sql"
run -1 -f "$W/schema.sql" >/dev/null
run -1 -f "$SQL/solo.sql" >/dev/null
# a home from before the migration, to see that it comes through unchanged
run >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'host@example.com'), ('00000000-0000-0000-0000-0000000000f2', 'sam@example.com');
insert into public.households (id, name) values ('00000000-0000-0000-0000-00000000aaaa', 'Normal');
insert into public.members (user_id, household, name, color) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000aaaa', 'Robin', '#0E7469'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000aaaa', 'Sam', '#C93D62');
SQL
run -1 -f "$SQL/coparent.sql" >/dev/null
run -1 -f "$SQL/coparent.sql" >/dev/null
echo "loaded: schema, solo, coparent (twice)"
run -f "$HERE/coparent.test.sql"

# ---------- two people at the same moment ----------
q() { run -At -c "$1"; }
both() { run -At -c "begin; $1; select pg_sleep(0.7); commit" >"$W/1" 2>&1 & local p=$!; sleep 0.25; run -At -c "$2" >"$W/2" 2>&1 || true; wait $p || true; }
check() { q "insert into t.results (name, ok, info) values ('together: $1', '$2' = '$3', 'got $2, wanted $3')"; }
me() { echo "select set_config('request.jwt.claims', '{\"sub\":\"$1\"}', false)"; }
A=$(q "select t.uid('ca')"); B=$(q "select t.uid('cb')"); C=$(q "select t.uid('cc')"); E=$(q "select t.uid('ce')")
H=$(q "$(me "$A"); select create_coparent_home('C', 'Alex', 'Jordan', 'UTC')" | tail -1)
q "$(me "$A"); select doc_set('cp_kids/leo', '{\"name\":\"Leo\"}')" >/dev/null
CODE=$(q "$(me "$A"); select make_kid_code('leo')" | tail -1)
both "select redeem_kid_code('$CODE', 'x')" "select redeem_kid_code('$CODE', 'y')"
check "one code, two phones: one gets in" "$(cat "$W/1" "$W/2" | grep -c '"ok": true')" 1
q "select add_kid_member('$CODE', '$E')" >/dev/null
check "the kid is in" "$(q "select count(*) from members where user_id = '$E' and role = 'kid'")" 1
q "insert into join_codes (code, household) values ('AAAAAA', '$H'), ('BBBBBB', '$H')"
both "$(me "$B"); select join_home('AAAAAA', 'Jordan')" "$(me "$C"); select join_home('BBBBBB', 'Casey')"
check "two joining: never three parents" "$(q "select count(*) from members where household = '$H' and role = 'parent'")" 2
q "insert into docs (household, path, coll, data) values ('$H', 'cp_swaps/z', 'cp_swaps', '{\"kind\":\"swap\",\"nights\":{\"2026-01-05\":\"b\"},\"by\":\"$A\",\"status\":\"asked\"}')"
both "$(me "$B"); select cp_answer('z', true)" "$(me "$A"); set role authenticated; select doc_update('cp_swaps/z', '{\"status\":\"cancelled\"}')"
check "answer and cancel: the answer stands" "$(q "select data->>'status' from docs where household = '$H' and path = 'cp_swaps/z'")" yes
both "$(me "$A"); select leave_home()" "$(me "$B"); select leave_home()"
check "both leaving: the home is gone" "$(q "select count(*) from households where id = '$H'")" 0
check "both leaving: the kid account is gone" "$(q "select count(*) from auth.users where id = '$E'")" 0

run -At -F ' ' -c "select 'FAILED:', name, '(' || coalesce(info, '') || ')' from t.results where not ok order by id"
run -At -c "select count(*) filter (where ok) || ' passed, ' || count(*) filter (where not ok) || ' failed' from t.results"
[ "$(q "select count(*) from t.results where not ok")" = 0 ]
