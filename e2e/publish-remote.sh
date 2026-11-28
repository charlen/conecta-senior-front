#!/usr/bin/env bash
# Publishes e2e/shots as a new version of "conecta-senior-front" in the titan-gallery,
# which only exists on celta (~/workdir/titan-gallery, data in ~/gallery-data).
#
#   bash e2e/publish-remote.sh "<rótulo>" ["<notas>"] [pasta-de-prints]
#   npm run e2e:publish -- "Apresentação" "Público e autenticação"
#
# Env:
#   GALLERY_SSH          ssh target (default zdev@celta-ssh.zoryuz.com, via cloudflared)
#   GALLERY_REMOTE_DIR   titan-gallery checkout on the remote (default ~/workdir/titan-gallery)
#   GALLERY_PROJECT      project id (default conecta-senior-front)
#
# The remote copy is not a git repo, so publish.sh can't read branch/commit there:
# they are appended to the notes instead.
set -euo pipefail
cd "$(dirname "$0")/.."

label=${1:?uso: e2e/publish-remote.sh "<rótulo>" ["<notas>"] [pasta-de-prints]}
notes=${2:-}
src=${3:-e2e/shots}
host=${GALLERY_SSH:-zdev@celta-ssh.zoryuz.com}
remote_dir=${GALLERY_REMOTE_DIR:-'~/workdir/titan-gallery'}
project=${GALLERY_PROJECT:-conecta-senior-front}
proxy='ProxyCommand=cloudflared access ssh --hostname %h'

[[ -d $src/desktop || -d $src/mobile ]] || { echo "sem prints em $src/<dispositivo>/: rode npm run e2e:shots" >&2; exit 1; }
command -v cloudflared >/dev/null || { echo "cloudflared não encontrado no PATH" >&2; exit 1; }

branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')
commit=$(git rev-parse --short HEAD 2>/dev/null || echo '?')
dirty=$(git status --porcelain 2>/dev/null | grep -q . && echo ' (com alterações locais)' || true)
notes="${notes:+$notes — }branch $branch @ $commit$dirty"

ssh_r() { ssh -o "$proxy" "$host" "$@"; }

tmp=$(ssh_r 'mktemp -d "${TMPDIR:-/tmp}/conecta-senior-shots.XXXXXX"')
cleanup() { ssh_r "rm -rf '$tmp'" || true; }
trap cleanup EXIT

echo "Enviando $(find "$src" -name '*.png' | wc -l | tr -d ' ') prints para $host:$tmp ..."
rsync -az -e "ssh -o '$proxy'" "$src/" "$host:$tmp/"

q() { printf '%q' "$1"; }
ssh_r "PROJECT_NAME=$(q 'Conecta Sênior') $remote_dir/scripts/publish.sh $(q "$project") $(q "$tmp") $(q "$label") $(q "$notes")"
