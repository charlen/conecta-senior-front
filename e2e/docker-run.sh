#!/usr/bin/env bash
# Runs Playwright inside the official image (same version as @playwright/test).
#
#   bash e2e/docker-run.sh [playwright test args...]   e.g. --project=mobile e2e/public-auth.spec.ts
#
# node_modules of the host (macOS) has darwin binaries (esbuild/rollup) that don't run in
# Linux, so the container gets its own node_modules in .e2e-node_modules/ (git-ignored),
# reinstalled with `npm ci` only when package-lock.json changes.
set -euo pipefail
cd "$(dirname "$0")/.."

image=mcr.microsoft.com/playwright:v1.65.1-noble
mkdir -p .e2e-node_modules e2e/shots

docker run --rm --ipc=host -u "$(id -u):$(id -g)" -e HOME=/tmp -e CI=1 \
  -v "$PWD":/work -v "$PWD/.e2e-node_modules":/work/node_modules -w /work \
  "$image" bash -c '
    set -euo pipefail
    hash=$(sha1sum package-lock.json | cut -d" " -f1)
    if [ "$(cat node_modules/.lock-hash 2>/dev/null)" != "$hash" ]; then
      echo "Instalando dependências do container (npm ci)..."
      find node_modules -mindepth 1 -maxdepth 1 -exec rm -rf {} +
      npm ci --no-audit --no-fund --loglevel=error
      echo "$hash" > node_modules/.lock-hash
    fi
    npx playwright test "$@"
  ' playwright "$@"
