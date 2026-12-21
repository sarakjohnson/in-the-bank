#!/usr/bin/env bash
# CI / local QA only. Never accepts a database URL or publishes a port.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run -d --rm --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17)
trap 'docker stop "$db" >/dev/null' EXIT
sql() { docker exec -i "$db" psql -U postgres -X -qAt -v ON_ERROR_STOP=1 "$@"; }
for attempt in {1..60}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
for file in supabase/tests/support/bootstrap.sql supabase/migrations/*.sql; do
  echo "Checking $file"
  sql < "$file" >/dev/null
done
# Hosted postgres cannot grant USAGE on the managed auth schema to the writer.
# Reproduce those privileges before executing the rollback and concurrency suites.
sql -c 'revoke usage on schema auth from itb_program_writer'
for file in supabase/tests/*.sql; do
  echo "Checking $file"
  sql < "$file" >/dev/null
done
node tests/support/program-parity.cjs | sql >/dev/null
node tests/support/program-restore.cjs | sql >/dev/null
echo 'Browser and SQL fixtures agree. Verified atomic household restore and isolated personal records.'

# These two sessions need a committed synthetic user, so run the race only
# in the disposable cluster above. Hold the first transaction until the other
# connection is waiting on the same row.
actor=00000000-0000-4000-8000-000000000001
home=00000000-0000-4000-8000-000000000002
sql <<SQL
-- This cluster is network-isolated and destroyed on exit. The earlier
-- rollback suites already verified that the shipping guard blocks upgrades.
alter table public.itb_household_state disable trigger itb_hold_program_upgrade;
insert into auth.users(id) values ('$actor');
insert into public.itb_households(id,owner_id) values ('$home','$actor');
insert into public.itb_memberships(user_id,household_id,role) values ('$actor','$home','owner');
insert into public.itb_household_state(household_id,data) values ('$home',
 '{"version":1,"meals":{},"variations":{},"pantry":[],"prep":{},"purchased":{},"manual":{},"ratings":{},"dinner":2,"breakfast":1,"lunch":1}');
SQL
login="set role authenticated; set request.jwt.claim.sub='$actor';"
upgrade="select public.itb_program_write('$home',0,gen_random_uuid(),'{\"action\":\"upgrade\"}');"
sql <<SQL &
begin;
$login
$upgrade
reset role;
do \$\$
begin
 for i in 1..200 loop
  perform pg_stat_clear_snapshot();
  if exists(select from pg_stat_activity where application_name='second_upgrade' and wait_event_type='Lock') then return; end if;
  perform pg_sleep(0.05);
 end loop;
 raise exception 'No overlapping row lock observed';
end \$\$;
commit;
SQL
first=$!
for attempt in {1..60}; do
  if [[ $(sql -c "select count(*) from pg_stat_activity where query like 'do %' and state='active'") == 1 ]]; then break; fi
  sleep 0.1
done
if result=$(sql -c "set application_name='second_upgrade'; $login $upgrade" 2>&1); then
  echo 'Both writers committed' >&2
  exit 1
fi
wait "$first"
[[ "$result" == *"Stale revision"* ]] || { echo "$result" >&2; exit 1; }
[[ $(sql -c 'select count(*) from public.itb_program_runs') == 1 ]]
[[ $(sql -c 'select count(*) from public.itb_program_weeks') == 4 ]]
[[ $(sql -c 'select revision from public.itb_household_state') == 1 ]]
echo 'Concurrent upgrades serialized. Exactly one run committed.'
