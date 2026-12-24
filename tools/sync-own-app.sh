#!/usr/bin/env bash
# Copies this app's code into the owner's own Homebase (a separate repo, database and link), so both apps
# have the same features. Run after every change, then commit and push both repos.
# Usage: tools/sync-own-app.sh ../homebase
# Not copied: config.js (each app has its own), the demo, docs, README and the review agents.
# The own app's copy keeps its own names on the shared tlenk99.github.io address:
#   - service worker caches are hbo-… (this app's are hbf-…), and old homebase-app-… caches are cleared;
#   - link previews point at /Homebase/.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
DST="$(cd "${1:?usage: tools/sync-own-app.sh <path to the own-app repo>}" && pwd)"
[ -f "$DST/config.js" ] || { echo "No config.js in $DST" >&2; exit 1; }
grep -q "ownApp: *true" "$DST/config.js" || { echo "$DST/config.js needs ownApp: true" >&2; exit 1; }
for f in index.html platform.js home3d.js furniture3d.js quickparse.js schedread.js manifest.webmanifest .nojekyll; do cp "$SRC/$f" "$DST/$f"; done
for d in icons kitchen vendor video supabase/functions; do rm -rf "${DST:?}/$d"; mkdir -p "$(dirname "$DST/$d")"; cp -a "$SRC/$d" "$DST/$d"; done
for f in schema.sql lights-friends.sql solo.sql deploy-functions.sh; do cp "$SRC/supabase/$f" "$DST/supabase/$f"; done
sed -e "s#tlenk99.github.io/Homebase-friends/#tlenk99.github.io/Homebase/#g" "$SRC/index.html" > "$DST/index.html"
sed -e "s/'hbf-/'hbo-/g" \
    -e "s#if (k.startsWith('hbo-') \&\& k !== CACHE)#if ((k.startsWith('hbo-') || k.startsWith('homebase-app-')) \&\& k !== CACHE)#" \
    -e "s#Named hbf-… so it never touches the other Homebase#Named hbo-… so it never touches the friends Homebase#" "$SRC/sw.js" > "$DST/sw.js"
grep -q "homebase-app-" "$DST/sw.js" || { echo "sw.js cache cleanup rewrite failed" >&2; exit 1; }
echo "Copied $(cd "$SRC" && git rev-parse --short HEAD) into $DST"
