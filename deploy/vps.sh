#!/usr/bin/env bash
# Executed over SSH. Only the dedicated EmDash directory and Compose project are managed.
set -euo pipefail
umask 077
dir=$1
sha=$2
phase=$3
[[ "$sha" =~ ^[0-9a-f]{40}$ ]]
[[ "$dir" == /* ]] || dir="$HOME/$dir"
[[ "$dir" == */lignineco-emdash && ! -L "$dir" ]]
[[ $(id -u) == 1000 ]] || { echo 'Bind mounts require the node container UID (1000)' >&2; exit 1; }
docker compose version >/dev/null
docker network inspect lignin >/dev/null
mkdir -p -- "$dir"
cd "$dir"
exec 9<.
flock -n 9 || { echo 'Deployment in progress' >&2; exit 1; }
if [[ ! -f .lignineco-emdash ]]; then
  [[ "$phase" == prepare && -z "$(find . -mindepth 1 -maxdepth 1 -print -quit)" ]] || {
    echo 'Refusing to overwrite an unrelated directory' >&2; exit 1;
  }
  [[ -z "$(docker ps -aq --filter label=com.docker.compose.project=lignineco-emdash)" ]] || {
    echo 'An EmDash project already exists elsewhere' >&2; exit 1;
  }
  chmod 700 .
  touch .lignineco-emdash
fi
for name in .env data uploads .incoming backups .release compose.yaml; do
  [[ ! -L "$name" ]] || exit 1
done
state=update
if [[ ! -s data/data.db ]]; then
  [[ ! -e data && ! -e uploads && ! -e .release ]] || {
    echo 'Incomplete existing installation. Restore the database from backup.' >&2; exit 1;
  }
  state=initialize
else
  [[ -d uploads && -s .env ]] || { echo 'Missing uploads or .env' >&2; exit 1; }
fi

if [[ "$phase" == prepare ]]; then
  if [[ ! -f .release ]]; then
    [[ -z "$(ss -H -ltn 'sport = :14321')" ]] || { echo 'Port 14321 in use' >&2; exit 1; }
  fi
  mkdir -p .incoming backups
  printf '%s\n' "$sha" >.incoming/sha
  echo "$state"
  exit 0
fi
[[ "$phase" == activate && "$(cat .incoming/sha)" == "$sha" ]]
image="lignineco-emdash:$sha"
docker image inspect "$image" >/dev/null
if [[ "$state" == initialize ]]; then
  [[ -s .incoming/initial.tar.gz ]]
  if [[ ! -e .env ]]; then
    {
      echo 'EMDASH_SITE_URL=https://lignineco.com'
      printf 'EMDASH_SETUP_PASSWORD='
      openssl rand -hex 24
      printf 'EMDASH_ENCRYPTION_KEY=emdash_enc_v1_'
      openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
      echo 'ENABLE_INDEXING=false'
      echo 'CONTACT_ENABLED=false'
    } >.incoming/env
    mv .incoming/env .env
  fi
  stage=$(mktemp -d .incoming/init.XXXXXX)
  tar -xzf .incoming/initial.tar.gz --no-same-owner -C "$stage"
  [[ -s "$stage/data/data.db" && -d "$stage/uploads" ]]
  mv "$stage/data" "$stage/uploads" .
  rm .incoming/initial.tar.gz
  rmdir "$stage"
else
  # Online backup includes committed WAL data without stopping the running site.
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  docker run --rm --network none -v "$PWD/data:/data" -v "$PWD/backups:/backups" "$image" \
    node --input-type=module -e '
      import {DatabaseSync, backup} from "node:sqlite"
      const db = new DatabaseSync("/data/data.db", {readOnly: true})
      await backup(db, process.argv[1])
      db.close()
    ' "/backups/$stamp.db"
fi
grep -q '^EMDASH_ENCRYPTION_KEY=.' .env
# Exercise the bind mount as the image user before replacing the running container.
docker run --rm --network none -v "$PWD/data:/app/data" "$image" sh -ec '
  umask 077
  mkdir -p data/sessions
  probe=$(mktemp data/sessions/.write-check.XXXXXX)
  printf ok > "$probe"
  test "$(cat "$probe")" = ok
  unlink "$probe"
'
printf 'RELEASE=%s\n' "$sha" >.incoming/release
docker compose --project-directory "$PWD" --env-file .incoming/release -f .incoming/compose.yaml config -q
if [[ -f .release ]]; then
  cp .release .previous
  cp compose.yaml .previous.yaml
fi
mv .incoming/compose.yaml compose.yaml
mv .incoming/release .release

launch() {
  docker compose --env-file .release -f compose.yaml up -d --wait --wait-timeout 150 || return 1
  curl -fsS --max-time 15 -H 'Host: localhost:14321' http://127.0.0.1:14321/sitemap.xml | grep -q '<loc>https://lignineco.com/</loc>' || return 1
  curl -fsS --max-time 15 -H 'Host: pl.localhost:14321' http://127.0.0.1:14321/sitemap.xml | grep -q '<loc>https://lignina.pl/</loc>'
}
if ! launch; then
  if [[ -s .previous && -s .previous.yaml ]]; then
    echo 'Health check failed. Reverting the application image.' >&2
    cp .previous .release
    cp .previous.yaml compose.yaml
    launch
  fi
  exit 1
fi
echo "Deployed $sha"
