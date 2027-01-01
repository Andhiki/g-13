#!/usr/bin/env bash
# Usage: production-smoke.sh <origin> <commit>
# Waits until <origin> serves <commit>, then checks its key pages. Sends only GET requests.
# Leaves out the alumni pages: their data comes from an upstream this project does not run.
set -euo pipefail

origin=$1
commit=$2
body=$(mktemp)
trap 'rm -f "$body"' EXIT

live=
for attempt in {1..24}; do
  live=$(curl -fsS --max-time 10 "$origin/deployed-commit.txt?attempt=${GITHUB_RUN_ID:-local}-$attempt" || true)
  if [ "$live" = "$commit" ]; then break; fi
  sleep 5
done
if [ "$live" != "$commit" ]; then
  echo "::error title=Production is not on the expected commit::Expected $commit, but $origin serves '${live:0:40}'."
  exit 1
fi
echo "$origin serves $commit"

failed=0
# /lecturers loads its list in the browser; /sitemap.xml reads the same list on the server.
for path in / /roadmap /lecturers /resources /sitemap.xml /api/curriculum; do
  status=$(curl -sS --max-time 20 --retry 2 -o "$body" -w '%{http_code}' "$origin$path" || true)
  if [ "$status" != 200 ]; then
    echo "::error title=Production smoke failed::GET $path answered HTTP $status."
    failed=1
  elif [ "$path" = /api/curriculum ] && ! jq -e 'length > 0' "$body" >/dev/null; then
    echo "::error title=Production smoke failed::GET $path returned no curriculum."
    failed=1
  else
    echo "GET $path answered 200"
  fi
done
exit "$failed"
