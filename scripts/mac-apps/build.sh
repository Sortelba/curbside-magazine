#!/bin/bash
# Baut die drei Mac-Apps neu nach ~/Applications (Benutzer-Programme):
#   Curbside.app            – zeigt die Benachrichtigungen mit CS-Logo (native)
#   Curbside Autoscan.app   – startet Autoscan.command unsichtbar (Anmeldeobjekt)
#   Curbside Admin.app      – öffnet das Admin Dashboard per Doppelklick
# Aufruf im Projektordner:  bash scripts/mac-apps/build.sh
# Nur Curbside.app + stündliche Autoscan-Erinnerung neu einrichten (die anderen
# Apps behalten so ihre macOS-Berechtigungen):
#                           bash scripts/mac-apps/build.sh --nur-mitteilungen
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT="$PWD"; HERE="$ROOT/scripts/mac-apps"; DEST="$HOME/Applications"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
LSR=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

# Icon aus public/logo/curbside-app-icon.png
mkdir "$TMP/CS.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s public/logo/curbside-app-icon.png --out "$TMP/CS.iconset/icon_${s}x${s}.png" >/dev/null
  d=$((s*2)); sips -z $d $d public/logo/curbside-app-icon.png --out "$TMP/CS.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/CS.iconset" -o "$TMP/CS.icns"
mkdir -p "$DEST"

applet() { # $1 Quelle, $2 App-Name, $3 Bundle-ID, $4 unsichtbar (1/0)
  local app="$DEST/$2.app"
  sed "s#/Users/steffenortelbach/Documents/GitHub/curbside-magazine#$ROOT#" "$HERE/$1" > "$TMP/src.applescript"
  rm -rf "$app"; osacompile -o "$app" "$TMP/src.applescript"
  cp "$TMP/CS.icns" "$app/Contents/Resources/applet.icns"
  rm -f "$app/Contents/Resources/Assets.car"   # sonst zeigt macOS das Standard-Symbol
  plutil -remove CFBundleIconName "$app/Contents/Info.plist" 2>/dev/null || true
  plutil -replace CFBundleIdentifier -string "$3" "$app/Contents/Info.plist"
  [ "$4" = 1 ] && plutil -replace LSUIElement -bool true "$app/Contents/Info.plist"
  codesign --force --deep -s - "$app"; "$LSR" -f "$app"
}
if [ "${1:-}" != "--nur-mitteilungen" ]; then
applet curbside-autoscan.applescript "Curbside Autoscan" com.sortelba.curbside-autoscan 1
applet curbside-admin.applescript "Curbside Admin" com.sortelba.curbside-admin 0
fi

# Native Mitteilungs-App
APP="$DEST/Curbside.app"; rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -o "$APP/Contents/MacOS/Curbside" "$HERE/curbside-notify.swift"
cp "$TMP/CS.icns" "$APP/Contents/Resources/AppIcon.icns"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Curbside</string>
<key>CFBundleIdentifier</key><string>com.sortelba.curbside-notify-app</string>
<key>CFBundleName</key><string>Curbside</string>
<key>CFBundleDisplayName</key><string>Curbside</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>12.0</string>
<key>LSUIElement</key><true/>
<key>NSPrincipalClass</key><string>NSApplication</string>
</dict></plist>
PLIST
codesign --force --deep -s - "$APP"; "$LSR" -f "$APP"

# Stündliche Prüfung (nach dem Ruhezustand wird sie beim Aufwachen nachgeholt).
# Entfernen: launchctl bootout gui/$(id -u)/com.sortelba.curbside-reminder
#            und die plist-Datei löschen.
LABEL=com.sortelba.curbside-reminder
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$LABEL</string>
<key>ProgramArguments</key><array>
<string>/usr/bin/open</string><string>-g</string><string>-n</string>
<string>-a</string><string>$APP</string><string>--args</string><string>--check</string>
</array>
<key>StartCalendarInterval</key><dict><key>Minute</key><integer>0</integer></dict>
</dict></plist>
PLIST
plutil -lint "$PLIST" >/dev/null
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Fertig: Apps liegen in $DEST"
