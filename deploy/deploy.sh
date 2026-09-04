#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env.production ]]; then
  echo "Missing .env.production. Copy .env.production.example and fill every value."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env.production
set +a

required=(DOMAIN ACME_EMAIL VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY VITE_SUPABASE_PROJECT_ID VITE_CAFE_UPI_ID VITE_OWNER_WHATSAPP)
for variable in "${required[@]}"; do
  if [[ -z "${!variable:-}" ]]; then
    echo "Missing required variable: ${variable}"
    exit 1
  fi
done

docker compose --env-file .env.production build --pull
docker compose --env-file .env.production up -d --remove-orphans
docker compose --env-file .env.production ps

for attempt in {1..20}; do
  if curl --fail --silent --show-error --max-time 5 "https://${DOMAIN}/healthz" >/dev/null; then
    echo "Deployment healthy: https://${DOMAIN}"
    exit 0
  fi
  sleep 3
done

echo "Health check failed. Inspect: docker compose logs --tail=200 web"
exit 1
