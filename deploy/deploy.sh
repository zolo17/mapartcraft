#!/usr/bin/env bash
# Build the site and push it to the self-hosted production origin.
#
#   MAPART_DEPLOY_HOST=user@host ./deploy/deploy.sh          # deploy the build
#   MAPART_DEPLOY_HOST=user@host ./deploy/deploy.sh --setup  # also (re)install
#                                                              Caddyfile + LaunchAgent
set -euo pipefail

: "${MAPART_DEPLOY_HOST:?set MAPART_DEPLOY_HOST=user@host (the origin machine)}"
cd "$(dirname "$0")/.."

# The repo default base is /mapartcraft/ (GitHub Pages); this origin serves
# the site from the domain root.
npm run build -- --base=/

ssh "$MAPART_DEPLOY_HOST" 'mkdir -p ~/sites/mapartcraft/public ~/Library/Logs'

if [[ "${1:-}" == "--setup" ]]; then
  scp deploy/Caddyfile "$MAPART_DEPLOY_HOST:sites/mapartcraft/Caddyfile"
  scp deploy/works.tusk.mapartcraft.plist "$MAPART_DEPLOY_HOST:sites/mapartcraft/works.tusk.mapartcraft.plist"
  ssh "$MAPART_DEPLOY_HOST" 'set -e
    /opt/homebrew/bin/caddy validate --adapter caddyfile --config ~/sites/mapartcraft/Caddyfile
    sed "s#__HOME__#$HOME#g" ~/sites/mapartcraft/works.tusk.mapartcraft.plist \
      > ~/Library/LaunchAgents/works.tusk.mapartcraft.plist
    launchctl bootout gui/$(id -u)/works.tusk.mapartcraft 2>/dev/null || true
    launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/works.tusk.mapartcraft.plist'
fi

# Static files are served straight from disk, so no restart is needed.
rsync -a --delete build/ "$MAPART_DEPLOY_HOST:sites/mapartcraft/public/"
echo "Deployed $(git rev-parse --short HEAD) to $MAPART_DEPLOY_HOST"
