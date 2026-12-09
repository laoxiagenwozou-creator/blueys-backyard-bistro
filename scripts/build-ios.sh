#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

device=${1:-}
if [[ $device == --install ]]; then
  device=$(xcrun devicectl list devices --json-output - | /usr/bin/python3 -c '
import json, sys
devices = json.load(sys.stdin)["result"]["devices"]
ipads = [d["identifier"] for d in devices
         if d["hardwareProperties"].get("reality") == "physical"
         and d["hardwareProperties"].get("deviceType") == "iPad"
         and d["connectionProperties"].get("tunnelState") == "connected"]
if len(ipads) != 1:
    sys.exit("需要一台已连接的实体 iPad（请解锁 iPad 并用数据线或同 Wi-Fi 连接）。")
print(ipads[0])
')
fi

/usr/bin/python3 game/pack.py

args=(-project iPad/BlueyBistro.xcodeproj -scheme BlueyBistro -configuration Release
      -destination 'generic/platform=iOS' -derivedDataPath build/iOS)

if [[ ${UNSIGNED:-0} == 1 ]]; then
  [[ -z $device ]] || { echo '安装到设备需要签名。' >&2; exit 2; }
  args+=(CODE_SIGNING_ALLOWED=NO)
else
  args+=(-allowProvisioningUpdates)
  if [[ -n ${DEVELOPMENT_TEAM:-} ]]; then args+=("DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM"); fi
fi

xcodebuild "${args[@]}" build
app="$root/build/iOS/Build/Products/Release-iphoneos/BlueyBistro.app"
test -s "$app/Bistro.html"

if [[ -n $device ]]; then
  xcrun devicectl device install app --device "$device" "$app" --timeout 60
  xcrun devicectl device process launch --device "$device" --terminate-existing family.blueybistro.summer.app --timeout 30
fi

echo "$app"
