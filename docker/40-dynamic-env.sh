#!/bin/sh
# Renders the runtime configuration the Angular app loads from /dynamic-env.json (environment.remoteEnv).
# Fails the container start when a value is missing, so a wrong stack is obvious, not silent.
set -eu
for v in APP_URL API_URL AUTH_ISSUER AUTH_CLIENT_ID; do
  eval "val=\${$v:-}"
  if [ -z "$val" ]; then
    echo "40-dynamic-env: $v is not set (see .env.example)" >&2
    exit 1
  fi
done
envsubst '${APP_URL} ${API_URL} ${AUTH_ISSUER} ${AUTH_CLIENT_ID}' \
  < /etc/nginx/dynamic-env.json.template > /tmp/dynamic-env.json
echo "40-dynamic-env: wrote /tmp/dynamic-env.json for $API_URL"
