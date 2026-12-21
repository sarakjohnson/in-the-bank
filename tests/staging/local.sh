#!/usr/bin/env bash
# Use a separate disposable Supabase stack. Never link this directory to a project.
set -euo pipefail
cd "$(dirname "$0")/../.."
root=$PWD
work=$(mktemp -d)
cd "$work"
cli() { npx --yes supabase@3.7.0 "$@"; }
cli init
cp -R "$root/supabase/migrations" supabase/
# This fixture exists only in the throwaway project, never in hosted migrations.
cp "$root/tests/staging/program-seed.sql" supabase/migrations/20261221201711_local_test_fixture.sql
# The runner has a private Mailpit inbox. Auth must require confirmation.
node <<'NODE'
const fs = require('node:fs');
const file = 'supabase/config.jsonc';
// Keep container listeners below the runner's ephemeral client port range.
let body = fs.readFileSync(file,'utf8').replace(/: 5432(\d)\b/g, ': 2432$1');
for (const [from,to] of [
  ['"enable_confirmations": false','"enable_confirmations": true'],
  ['"email_sent": 2,','"email_sent": 12,'],
  ['"https://127.0.0.1:3000"','"http://127.0.0.1:3000/in-the-bank/"']
]) {
  if (!body.includes(from)) throw Error('Review CLI test configuration');
  body = body.replace(from,to);
}
fs.writeFileSync(file,body);
NODE
trap 'cli stop --no-backup' EXIT
# A failed start must not expose keys or database connection strings in logs.
cli start -x studio,postgres-meta,edge-runtime,logflare,vector,supavisor,storage-api,imgproxy,realtime >/dev/null
key=$(cli status -o env | sed -n 's/^PUBLISHABLE_KEY="\([^"]*\)"/\1/p')
[[ "$key" == sb_publishable_* ]] || { echo 'Missing test publishable key'; exit 1; }
ITB_LOCAL_KEY="$key" node "$root/tests/staging/run.cjs"
