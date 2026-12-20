#!/bin/bash
set -euo pipefail
: "${RESTIC_REPOSITORY:?}" "${RESTIC_PASSWORD_FILE:?}"
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
chown nitka:nitka "$dir"
runuser -u nitka -- env DATA_DIR=/var/lib/nitka /usr/bin/node /opt/nitka/server.mjs backup "$dir/shop.sqlite"
cd "$dir"
install -d -m 0700 -o nitka -g nitka /var/lib/nitka/media
restic backup --tag nitka shop.sqlite /var/lib/nitka/media /opt/nitka /etc/caddy/Caddyfile /etc/systemd/system/nitka.service
restic check
