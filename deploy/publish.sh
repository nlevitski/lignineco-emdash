#!/usr/bin/env bash
# Run only from a trusted main-branch checkout on a GitHub-hosted runner.
set -euo pipefail
umask 077
[[ "$VPS_HOST" =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]] || { echo "Invalid VPS_HOST"; exit 1; }
[[ "$VPS_USER" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]] || { echo "Invalid VPS_USER"; exit 1; }
case "$VPS_PATH" in
  "~/"*) path="${VPS_PATH:2}" ;;
  /*) path="$VPS_PATH" ;;
  *) echo 'VPS_PATH must start with ~/ or /'; exit 1 ;;
esac
path="${path%/}"
[[ "$path" =~ ^/?([a-zA-Z0-9_-]+/)*lignineco-emdash$ ]] || {
  echo 'Use a dedicated VPS_PATH ending in /lignineco-emdash'; exit 1;
}
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
printf '%s\n' "$VPS_SSH_KEY" | tr -d '\r' > "$tmp/key"
unset VPS_SSH_KEY
ssh-keygen -y -P '' -f "$tmp/key" >/dev/null
# Pin the server key previously verified over the existing SSH connection.
printf '%s %s\n' "$VPS_HOST" 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOSb1PhThCVc6Ed/ctjTtKkkj7NGYg1aHq+7efa0C/71' > "$tmp/hosts"
target="$VPS_USER@$VPS_HOST"
options=(-i "$tmp/key" -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes
  -o UserKnownHostsFile="$tmp/hosts" -o ConnectTimeout=20 -o ServerAliveInterval=20)
remote() {
  ssh "${options[@]}" "$target" bash -s -- "$path" "$GITHUB_SHA" "$1" < deploy/vps.sh
}

state=$(remote prepare)
files=(deploy/compose.yaml)
case "$state" in
  initialize)
    echo 'Creating a fresh database from public Strapi content'
    pnpm import:strapi
    pnpm test
    tar -czf "$tmp/initial.tar.gz" data/data.db uploads
    files+=("$tmp/initial.tar.gz")
    ;;
  update) echo 'Preserving the existing database, uploads and environment' ;;
  *) echo 'Unexpected destination state'; exit 1 ;;
esac
scp -q "${options[@]}" "${files[@]}" "$target:$path/.incoming/"
docker save "lignineco-emdash:$GITHUB_SHA" | gzip -1 | ssh "${options[@]}" "$target" docker load
remote activate
