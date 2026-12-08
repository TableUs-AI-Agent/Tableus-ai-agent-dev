#!/usr/bin/env bash
# Deploy the latest origin/main to production. See docs/deploy.md.
#
#   scripts/deploy.sh [api|web]
#
# Run scripts/migrate.sh production first when the commit adds a migration.
# Deploys ship a clean `git archive` export, never the working tree.
set -euo pipefail

part="${1:-all}"
railway_project="tableus-production"
vercel_project="tableus-production"
api="https://api.table-us.com"
case "$part" in all|api|web) ;; *) echo "usage: scripts/deploy.sh [api|web]" >&2; exit 2 ;; esac

build_of() {
  curl -fsS --max-time 15 "$1/health" | python3 -c 'import json, sys; print(json.load(sys.stdin).get("build") or "")'
}

git fetch --quiet origin main
sha="$(git rev-parse origin/main)"
echo "Deploying $sha to production ($part)."

export_dir="$(mktemp -d "${TMPDIR:-/tmp}/tableus-production.XXXXXX")"
trap 'rm -rf "$export_dir"' EXIT
git archive "$sha" | tar -x -C "$export_dir"

if [ "$part" != web ]; then
  (
    cd "$export_dir"
    railway link --project "$railway_project" --environment production --service api >/dev/null
    railway variable set "TABLEUS_BUILD_SHA=$sha" --skip-deploys >/dev/null
    railway up --detach
  )
  echo "Waiting for $api to report $sha..."
  for _ in $(seq 1 60); do
    if [ "$(build_of "$api" 2>/dev/null || true)" = "$sha" ]; then break; fi
    sleep 10
  done
  [ "$(build_of "$api")" = "$sha" ] || { echo "The API did not come up on $sha." >&2; exit 1; }
  curl -fsS --max-time 30 "$api/health/ready" >/dev/null
  echo "API is live and ready on $sha."
fi

if [ "$part" != api ]; then
  (
    cd "$export_dir"
    vercel link --yes --project "$vercel_project" >/dev/null
    vercel deploy --prod --yes \
      --build-env "TABLEUS_DEPLOY_ENV=production" \
      --build-env "TABLEUS_API_ORIGIN=$api" \
      --build-env "TABLEUS_BUILD_SHA=$sha" \
      --build-env "NEXT_PUBLIC_SOURCE_SHA=$sha"
  )
  echo "Web is deployed on $sha."
fi
