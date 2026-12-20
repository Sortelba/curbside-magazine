#!/bin/bash
set -u

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ ! -d "$ROOT_DIR/.git" ]; then
  for candidate in \
    "$HOME/Documents/GitHub/curbside-magazine" \
    "$HOME/curbside-magazine" \
    "/Users/steffenortelbach/Documents/GitHub/curbside-magazine"; do
    if [ -d "$candidate/.git" ]; then
      ROOT_DIR="$candidate"
      break
    fi
  done
fi

cd "$ROOT_DIR" || {
  echo "Projektordner nicht gefunden."
  exit 1
}

PORT=3000
# Admin-Passwort aus .env.local (ADMIN_KEY=...)
ADMIN_KEY="$(grep -E '^ADMIN_KEY=' "$ROOT_DIR/.env.local" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '[:space:]"')"
if [ -z "$ADMIN_KEY" ]; then
  echo "Kein ADMIN_KEY in .env.local gefunden. Bitte eine Zeile ADMIN_KEY=dein-passwort eintragen."
  [ -t 0 ] && read -r -p "Enter zum Schließen..." _
  exit 1
fi
URL="http://localhost:$PORT/admin?key=$ADMIN_KEY"

wait_for_server() {
  # bis zu 5 Min. (erster Start nach langer Pause kann dauern)
  for i in {1..300}; do
    if curl -fsS -o /dev/null --max-time 5 "http://localhost:$PORT" 2>/dev/null; then
      return 0
    fi
    sleep 1
  done
  return 1
}

close_terminal_window() {
  # Nur wenn per Doppelklick im Terminal gestartet – nicht aus "Curbside Admin.app"
  [ "${TERM_PROGRAM:-}" = "Apple_Terminal" ] || return 0
  osascript -e 'tell application "Terminal" to close (every window whose frontmost is true)' >/dev/null 2>&1 || true
}

if ! lsof -Pi ":$PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
  echo "Starte Curbside Admin..."
  nohup npm run dev -- --hostname 127.0.0.1 > "$ROOT_DIR/server.log" 2>&1 &
  if ! wait_for_server; then
    echo "Server konnte nicht gestartet werden. Bitte server.log prüfen:"
    echo "$ROOT_DIR/server.log"
    close_terminal_window
    exit 1
  fi
fi

echo "Öffne Admin Dashboard..."
open "$URL"
close_terminal_window
exit 0
