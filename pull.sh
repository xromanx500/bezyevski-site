#!/data/data/com.termux/files/usr/bin/bash
# Pulls a new version of the site from GitHub and installs it.
# Only public/ - the pages the site already shows anyone. The server itself,
# the password and the messages are not in the repository and are not touched.
# Runs forever. Never touches data/ or uploads/ - those are Roman's, not mine.
# If the new version does not answer after the restart, it puts the old one back.

REPO_RAW="https://raw.githubusercontent.com/xromanx500/bezyevski-site/main"     # https://raw.githubusercontent.com/<user>/<repo>/main
REPO_TAR="https://codeload.github.com/xromanx500/bezyevski-site/tar.gz/refs/heads/main"     # https://codeload.github.com/<user>/<repo>/tar.gz/refs/heads/main
HOME_DIR="$HOME/srv"
LOG="$HOME_DIR/pull.log"
STAMP="$HOME_DIR/data/version.txt"

log(){ echo "$(date '+%F %T') $*" >> "$LOG"; }
trim(){ [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 200000 ] && tail -c 100000 "$LOG" > "$LOG.t" && mv "$LOG.t" "$LOG"; }

alive(){ [ "$(curl -s -m 10 -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/healthz)" = "200" ]; }

cd "$HOME_DIR" || exit 1
mkdir -p data

while true; do
  sleep 180
  trim

  WANT=$(curl -s -m 20 "$REPO_RAW/VERSION" | tr -d '\r\n ')
  case "$WANT" in ''|*[!0-9a-zA-Z._-]*) continue ;; esac     # nothing, or junk - skip
  HAVE=$(cat "$STAMP" 2>/dev/null | tr -d '\r\n ')
  [ "$WANT" = "$HAVE" ] && continue

  log "new version $WANT (have ${HAVE:-none}) - downloading"
  rm -rf "$HOME_DIR/.new" && mkdir -p "$HOME_DIR/.new"
  if ! curl -s -m 180 -L "$REPO_TAR" | tar xz -C "$HOME_DIR/.new" --strip-components=1; then
    log "download failed - will try again later"; rm -rf "$HOME_DIR/.new"; continue
  fi
  if [ ! -f "$HOME_DIR/.new/public/index.html" ]; then
    log "download looks incomplete - ignoring it"; rm -rf "$HOME_DIR/.new"; continue
  fi

  # keep the running version so it can come back
  rm -rf "$HOME_DIR/.prev" && mkdir -p "$HOME_DIR/.prev"
  cp -a "$HOME_DIR/public" "$HOME_DIR/.prev/" 2>/dev/null

  install_from(){
    rm -rf "$HOME_DIR/public"
    cp -a "$1/public" "$HOME_DIR/public"
  }

  install_from "$HOME_DIR/.new"
  pkill -f "node server.js"
  sleep 8

  OK=0
  for i in 1 2 3 4 5 6; do alive && { OK=1; break; }; sleep 5; done

  if [ "$OK" = "1" ]; then
    echo "$WANT" > "$STAMP"
    log "version $WANT is live"
    rm -rf "$HOME_DIR/.new" "$HOME_DIR/.prev"
  else
    log "version $WANT did not answer - putting the old one back"
    install_from "$HOME_DIR/.prev"
    pkill -f "node server.js"
    sleep 8
    alive && log "old version is back up" || log "old version is not answering either - watch.sh should take over"
    rm -rf "$HOME_DIR/.new" "$HOME_DIR/.prev"
    echo "$WANT" > "$STAMP"     # do not loop on a broken version
  fi
done
