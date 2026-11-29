#!/usr/bin/env bash
# Runs on the server (from .github/workflows/deploy.yml, or by hand) in /opt/alterf1:
#   ./deploy.sh <image-tag>
# Pins the images to the tag in .env, pulls them, (re)starts the stack and waits until it is
# healthy. The GHCR login is done by the caller.
set -euo pipefail

tag="${1:?usage: deploy.sh <image-tag>}"
if [[ ! "$tag" =~ ^[0-9a-f]{7,40}$ ]]; then
  echo "deploy.sh: image tag must be a git commit SHA, got '$tag'" >&2
  exit 1
fi

cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "deploy.sh: .env is missing; run setup-server.sh first" >&2
  exit 1
fi

# Remember the tag so a plain `docker compose up -d` after a reboot runs the same images.
if grep -q '^IMAGE_TAG=' .env; then
  sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${tag}/" .env
else
  printf 'IMAGE_TAG=%s\n' "$tag" >> .env
fi

compose=(docker compose -f docker-compose.prod.yml)

"${compose[@]}" pull --quiet
# The loader is a one-shot job: compose re-runs it (it skips work when F1DB is current) and the
# backend waits for it, so new F1DB pins from the weekly update PR load here.
"${compose[@]}" up -d --remove-orphans --wait --wait-timeout 600

# Keep the disk small on tiny VMs: drop images no container uses any more.
docker image prune -f --filter "until=168h" >/dev/null

echo "deploy.sh: running ${tag}"
"${compose[@]}" ps --format 'table {{.Service}}\t{{.Status}}'
