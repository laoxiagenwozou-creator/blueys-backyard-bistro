#!/bin/sh
set -eu
out="$1"
root="$(cd "$(dirname "$0")/.." && pwd)"
/usr/bin/python3 "$root/game/pack.py" >/dev/null
cp "$root/game/preview/index.html" "$out"
