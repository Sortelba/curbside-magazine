#!/bin/bash
set -u
set -o pipefail

# Läuft unsichtbar, wenn es über "Curbside Autoscan.app" gestartet wird
# (AUTOSCAN_HEADLESS=1). Dann gibt es Mac-Benachrichtigungen statt Terminal.
HEADLESS="${AUTOSCAN_HEADLESS:-0}"

# Immer im Ordner arbeiten, in dem dieses Script liegt (dem echten Projekt).
# Früher wurde auf ~/curbside-magazine umgeleitet – das war aber eine alte,
# separate Kopie, d.h. Scan + Publish liefen im falschen Projekt.
DIR="$(cd "$(dirname "$0")" && pwd -P)"
cd "$DIR" || {
  echo "Fehler: Projektordner konnte nicht gefunden werden."
  exit 1
}

[ "$HEADLESS" = "1" ] || clear
echo "================================================"
echo "   CURBSIDE MAGAZINE - AUTOSCAN & PUBLISH       "
echo "================================================"
echo " Projekt: $DIR"
echo "================================================"
echo ""

PORT=3000

# Benachrichtigung (an/aus im Admin Dashboard → Einstellungen → Benachrichtigungen)
notify() {
  node "$DIR/scripts/notify.mjs" "$@" >/dev/null 2>&1 || true
}

fail() {
  notify error "Autoscan fehlgeschlagen" "$1"
  echo ""
  echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
  echo " FEHLER: $1"
  echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
  [ "$HEADLESS" = "1" ] || read -p "Drücke ENTER zum Beenden..."
  exit 1
}

echo "Start: $(date '+%Y-%m-%d %H:%M:%S')"
notify scanStart "Scan startet" "Suche nach neuen Skate-News …"

PID=$(lsof -Pi ":$PORT" -sTCP:LISTEN -t 2>/dev/null | head -1)
if [ -n "$PID" ]; then
  # Prüfen, ob der laufende Server aus DIESEM Ordner gestartet wurde.
  SERVER_DIR=$(lsof -a -p "$PID" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -1)
  SERVER_DIR=$(cd "$SERVER_DIR" 2>/dev/null && pwd -P)
  if [ "$SERVER_DIR" != "$DIR" ]; then
    echo "Auf Port $PORT läuft ein Server aus einem ANDEREN Ordner:"
    echo "   $SERVER_DIR"
    fail "Bitte zuerst 'Stop Admin.command' ausführen und Autoscan neu starten."
  fi
  echo "[1/3] Server läuft bereits auf Port $PORT."
else
  echo "[1/3] Starte Server im Hintergrund..."
  nohup npm run dev -- --hostname 127.0.0.1 > "$DIR/server.log" 2>&1 &
  echo "      Warte auf Initialisierung (kann bis zu 15 Min. dauern,"
  echo "      falls iCloud Dateien erst herunterladen muss)..."
  READY=0
  for i in {1..900}; do
    if curl -fsS -o /dev/null --max-time 5 "http://localhost:$PORT" 2>/dev/null; then
      READY=1
      break
    fi
    [ $((i % 30)) -eq 0 ] && echo "      ... noch nicht bereit ($((i / 60)) Min.)"
    sleep 1
  done
  [ "$READY" -eq 1 ] || fail "Server ist nach 15 Minuten nicht gestartet. Bitte prüfe server.log."
fi

echo "[2/3] Starte News-Scanner & Auto-Publish (Top 3)..."
SCAN_LOG="$(mktemp)"
node scripts/auto-publish.mjs 2>&1 | tee "$SCAN_LOG" || fail "Der Auto-Scan ist fehlgeschlagen. Bitte prüfe server.log."
PUBLISHED=$(sed -n 's/^\[\*\] \([0-9][0-9]*\) veröffentlicht.*/\1/p' "$SCAN_LOG" | tail -1)
rm -f "$SCAN_LOG"

echo "[3/3] Übertrage Änderungen zu GitHub..."
# Instagram-Beitrag erst nach der Erfolgs-Benachrichtigung erstellen (s. unten)
echo "" | SKIP_INSTA=1 bash "$DIR/Publish.command" || fail "Publish zu GitHub fehlgeschlagen."

if [ "${PUBLISHED:-0}" -gt 0 ]; then
  notify scanSuccess "Scan erfolgreich" "$PUBLISHED neue Beiträge veröffentlicht und zu GitHub hochgeladen. Homepage ist in ca. 2 Min. aktuell."
else
  notify scanSuccess "Scan erfolgreich" "Keine neuen Beiträge gefunden. Änderungen wurden zu GitHub hochgeladen."
fi

# Instagram-Karussell aus den neuen News (meldet sich selbst, wenn fertig).
# Fehler hier ändern nichts am erfolgreichen Publish.
node "$DIR/scripts/make-insta-posts.mjs" 2>&1 | grep -v "^Fontconfig" || true

echo ""
echo "================================================"
echo "   ALLES ERLEDIGT! DEINE NEWS SIND LIVE.        "
echo "================================================"
echo ""

# Bei Erfolg schließt sich das Terminal-Fenster nach kurzer Pause von selbst.
# (Bei Fehlern bleibt es offen – siehe fail() oben.)
if [ "$HEADLESS" != "1" ] && [ "${TERM_PROGRAM:-}" = "Apple_Terminal" ]; then
  echo "Fenster schließt sich in 5 Sekunden..."
  sleep 5
  MY_TTY=$(tty)
  # Läuft unabhängig weiter, nachdem dieses Script beendet ist, und schließt
  # genau das Fenster, in dem dieses Script lief.
  nohup osascript \
    -e 'on run argv' \
    -e 'delay 1' \
    -e 'tell application "Terminal"' \
    -e 'repeat with w in windows' \
    -e 'repeat with t in tabs of w' \
    -e 'if tty of t is (item 1 of argv) then' \
    -e 'close w saving no' \
    -e 'return' \
    -e 'end if' \
    -e 'end repeat' \
    -e 'end repeat' \
    -e 'end tell' \
    -e 'end run' \
    "$MY_TTY" >/dev/null 2>&1 &
fi
exit 0
