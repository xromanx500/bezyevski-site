#!/data/data/com.termux/files/usr/bin/bash
# Keeps the phone's copy of the site in step with GitHub, and mails a weekly backup.
#
# It updates the pages, the server code and this script itself. It never touches
# data/ or uploads/ - the messages, the files people sent and the passwords are
# Roman's and stay only on this phone.
#
# Before installing anything it checks that the download really contains every
# file the site needs (MANIFEST). After restarting it checks that the site
# actually answers on several addresses, not just one. If either check fails the
# previous version goes back up.

REPO_RAW="https://raw.githubusercontent.com/xromanx500/bezyevski-site/main"     # https://raw.githubusercontent.com/<user>/<repo>/main
REPO_TAR="https://codeload.github.com/xromanx500/bezyevski-site/tar.gz/refs/heads/main"     # https://codeload.github.com/<user>/<repo>/tar.gz/refs/heads/main

HOME_DIR="$HOME/srv"
LOG="$HOME_DIR/pull.log"
STAMP="$HOME_DIR/data/version.txt"
SKIP="$HOME_DIR/data/skip-version.txt"
BACKUP_STAMP="$HOME_DIR/data/last-backup.txt"
CODE="server.js stats.js zipper.js mailer.js backup.js setpw.js setmail.js"

log(){ echo "$(date '+%F %T') $*" >> "$LOG"; }
trim(){ [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 200000 ] && tail -c 100000 "$LOG" > "$LOG.t" && mv "$LOG.t" "$LOG"; }

code_at(){ curl -s -m 15 -o /dev/null -w '%{http_code}' "http://127.0.0.1:8080$1"; }
build_at(){ curl -s -m 15 "http://127.0.0.1:8080/healthz" | awk '{print $2}'; }

# The server is launched in more than one way over the life of this phone, so
# match it loosely. A restart that does not happen is the failure this whole
# check exists to catch.
stop_server(){
  pkill -f "node server.js"      2>/dev/null
  pkill -f "node .*srv/server.js" 2>/dev/null
  pkill -f "srv/server.js"       2>/dev/null
}

# Something else normally brings the server back. If it does not, start it here
# rather than leave the phone serving whatever was running before.
start_if_down(){
  [ "$(code_at /healthz)" = "200" ] && return 0
  cd "$HOME_DIR" || return 1
  nohup node server.js >> "$HOME_DIR/server.log" 2>&1 &
  sleep 6
}

# The site is healthy only if the pages a visitor actually loads come back.
# /healthz alone is not enough: it answered fine on the day the fonts and the
# admin page had been wiped off the phone.
# $1, when given, is the build the running server must report. Without it the
# check only asks whether the site is up at all (used when rolling back).
healthy(){
  [ "$(code_at /healthz)" = "200" ] || return 1
  [ "$(code_at /)" = "200" ] || return 1
  [ "$(code_at /admin)" = "200" ] || return 1
  [ "$(code_at /sitemap.txt)" = "200" ] || return 1
  if [ -n "$1" ]; then
    [ "$(build_at)" = "$1" ] || return 1
  fi
  return 0
}

cd "$HOME_DIR" || exit 1
mkdir -p data

# ---- backup, every other day -----------------------------------------
# backup.js only actually mails something when the messages have changed, so
# checking this often costs nothing when nobody has written.
BACKUP_EVERY=172800        # 48 hours
RETRY_IN=3600              # after a failed send, try again in an hour

maybe_backup(){
  now=$(date +%s)
  last=$(cat "$BACKUP_STAMP" 2>/dev/null | tr -d '\r\n ')
  case "$last" in ''|*[!0-9]*) last=0 ;; esac
  [ $((now - last)) -lt "$BACKUP_EVERY" ] && return 0

  node "$HOME_DIR/backup.js" >> "$LOG" 2>&1
  case "$?" in
    0) echo "$now" > "$BACKUP_STAMP"; log "backup mailed" ;;
    3) echo "$now" > "$BACKUP_STAMP"; log "backup: nothing new" ;;
    2) echo "$now" > "$BACKUP_STAMP"; log "backup: mail is not set up on this phone" ;;
    *) echo "$((now - BACKUP_EVERY + RETRY_IN))" > "$BACKUP_STAMP"
       log "backup failed - trying again in an hour" ;;
  esac
}

while true; do
  sleep 180
  trim
  maybe_backup

  WANT=$(curl -s -m 20 "$REPO_RAW/VERSION" | tr -d '\r\n ')
  case "$WANT" in ''|*[!0-9a-zA-Z._-]*) continue ;; esac     # nothing, or junk - skip
  HAVE=$(cat "$STAMP" 2>/dev/null | tr -d '\r\n ')
  [ "$WANT" = "$HAVE" ] && continue
  [ "$WANT" = "$(cat "$SKIP" 2>/dev/null | tr -d '\r\n ')" ] && continue   # already failed once

  log "new version $WANT (have ${HAVE:-none}) - downloading"
  rm -rf "$HOME_DIR/.new" && mkdir -p "$HOME_DIR/.new"
  if ! curl -s -m 300 -L "$REPO_TAR" | tar xz -C "$HOME_DIR/.new" --strip-components=1; then
    log "download failed - will try again later"; rm -rf "$HOME_DIR/.new"; continue
  fi

  # Every path in MANIFEST must be present, or the download is not installed.
  MISSING=""
  if [ -f "$HOME_DIR/.new/MANIFEST" ]; then
    while IFS= read -r p; do
      case "$p" in ''|'#'*) continue ;; esac
      [ -s "$HOME_DIR/.new/$p" ] || MISSING="$MISSING $p"
    done < "$HOME_DIR/.new/MANIFEST"
  else
    MISSING=" MANIFEST"
  fi
  if [ -n "$MISSING" ]; then
    log "download is missing:$MISSING - ignoring this version"
    rm -rf "$HOME_DIR/.new"
    echo "$WANT" > "$STAMP"          # do not download the same broken version forever
    continue
  fi

  # keep the running version so it can come back
  rm -rf "$HOME_DIR/.prev" && mkdir -p "$HOME_DIR/.prev"
  cp -a "$HOME_DIR/public" "$HOME_DIR/.prev/" 2>/dev/null
  for f in $CODE pull.sh; do
    [ -f "$HOME_DIR/$f" ] && cp -a "$HOME_DIR/$f" "$HOME_DIR/.prev/"
  done

  install_from(){
    rm -rf "$HOME_DIR/public"
    cp -a "$1/public" "$HOME_DIR/public"
    for f in $CODE; do
      [ -f "$1/$f" ] && cp -a "$1/$f" "$HOME_DIR/$f"
    done
  }

  # The stamp is written before the restart, because the server reads it at
  # startup and reports it on /healthz - that is how we tell a real restart
  # from an old process that simply never died.
  install_from "$HOME_DIR/.new"
  echo "$WANT" > "$STAMP"
  stop_server
  sleep 8
  start_if_down

  OK=0
  for i in 1 2 3 4 5 6 7 8; do healthy "$WANT" && { OK=1; break; }; sleep 5; done
  if [ "$OK" != "1" ]; then
    log "restart did not take - trying once more"
    stop_server; sleep 10; start_if_down
    for i in 1 2 3 4 5 6; do healthy "$WANT" && { OK=1; break; }; sleep 5; done
  fi

  if [ "$OK" = "1" ]; then
    log "version $WANT is live"
    NEWPULL="$HOME_DIR/.pull.new"
    rm -f "$NEWPULL"
    [ -f "$HOME_DIR/.new/pull.sh" ] && cp -a "$HOME_DIR/.new/pull.sh" "$NEWPULL"
    rm -rf "$HOME_DIR/.new" "$HOME_DIR/.prev"
    # this script updates itself last, once the new version is known to be good
    if [ -f "$NEWPULL" ] && ! cmp -s "$NEWPULL" "$HOME_DIR/pull.sh"; then
      cp -a "$NEWPULL" "$HOME_DIR/pull.sh" 2>/dev/null
      rm -f "$NEWPULL"
      chmod +x "$HOME_DIR/pull.sh"
      log "updating myself and restarting"
      exec "$HOME_DIR/pull.sh"
    fi
  else
    log "version $WANT is not the one running - putting the old one back"
    install_from "$HOME_DIR/.prev"
    [ -f "$HOME_DIR/.prev/pull.sh" ] && cp -a "$HOME_DIR/.prev/pull.sh" "$HOME_DIR/pull.sh"
    stop_server
    sleep 8
    start_if_down
    healthy && log "old version is back up" || log "old version is not answering either - watch.sh should take over"
    rm -rf "$HOME_DIR/.new" "$HOME_DIR/.prev"
    # The stamp goes back to what is really running, so /healthz keeps telling
    # the truth. The bad version is remembered separately and skipped.
    echo "${HAVE:-unknown}" > "$STAMP"
    echo "$WANT" > "$SKIP"
  fi
done
