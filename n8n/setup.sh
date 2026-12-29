#!/bin/sh
# Loads the two signing secrets and the workflows into n8n, then publishes them.
# Safe to run again: imports replace items that have the same id.
set -eu

here=$(dirname "$0")
credentials=$(mktemp)
trap 'rm -f "$credentials"' EXIT
chmod 600 "$credentials"

node -e '
  const need = (name) => process.env[name] || (console.error(`${name} is not set`), process.exit(1));
  const credential = (id, name, secret) => ({ id, name, type: "crypto", data: { hmacSecret: secret } });
  process.stdout.write(JSON.stringify([
    credential("convexToLendloop", "LendLoop: Convex to n8n", need("CONVEX_TO_N8N_SECRET")),
    credential("lendloopToConvex", "LendLoop: n8n to Convex", need("N8N_TO_CONVEX_SECRET")),
  ]));
' > "$credentials"

n8n import:credentials --input="$credentials"
n8n import:workflow --separate --input="$here/workflows"
for id in lendloopRequest1 lendloopErrors01 lendloopNotify01 lendloopRemind01; do
  n8n publish:workflow --id="$id"
done
