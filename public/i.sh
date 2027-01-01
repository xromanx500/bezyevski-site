#!/data/data/com.termux/files/usr/bin/bash
# One-time install. Safe to run twice.
#
# From here on the phone updates its whole server from GitHub by itself - the
# pages, the server code and the updater. It also starts mailing a weekly
# backup of everything visitors sent.
#
# Nothing in data/ or uploads/ is touched: the messages, the files people sent,
# the admin password and the mail settings stay on this phone only.

set -e
RAW="https://raw.githubusercontent.com/xromanx500/bezyevski-site/main"
TAR="https://codeload.github.com/xromanx500/bezyevski-site/tar.gz/refs/heads/main"
D="$HOME/srv"
B="$HOME/.termux/boot/start-bezyevski.sh"
CODE="server.js stats.js zipper.js mailer.js backup.js setpw.js setmail.js"

cd "$D"

echo "downloading..."
rm -rf .inst && mkdir -p .inst
curl -sfL -m 300 "$TAR" | tar xz -C .inst --strip-components=1

echo "checking the download..."
MISSING=""
[ -f .inst/MANIFEST ] || { echo "the download has no MANIFEST - nothing was changed"; rm -rf .inst; exit 1; }
while IFS= read -r p; do
  case "$p" in ''|'#'*) continue ;; esac
  [ -s ".inst/$p" ] || MISSING="$MISSING $p"
done < .inst/MANIFEST
if [ -n "$MISSING" ]; then
  echo "the download is missing:$MISSING"
  echo "nothing was changed."
  rm -rf .inst
  exit 1
fi

echo "keeping a copy of what is running now..."
rm -rf .before-install && mkdir -p .before-install
cp -a public .before-install/ 2>/dev/null || true
for f in $CODE pull.sh; do [ -f "$f" ] && cp -a "$f" .before-install/; done

echo "installing..."
rm -rf public
cp -a .inst/public public
for f in $CODE; do [ -f ".inst/$f" ] && cp -a ".inst/$f" "$f"; done
cp -a .inst/pull.sh pull.sh
chmod +x pull.sh
mkdir -p data
cat .inst/VERSION | tr -d '\r\n ' > data/version.txt
rm -rf .inst

# start the updater at boot, next to the server, the tunnel and the watchdog
if [ -f "$B" ] && ! grep -q 'pull.sh' "$B"; then
  printf 'sleep 5\nnohup ./pull.sh > /dev/null 2>&1 &\n' >> "$B"
  echo "added the updater to the boot script"
fi

echo "restarting..."
pkill -f "srv/pull.sh" 2>/dev/null || true
pkill -f "node server.js" 2>/dev/null || true
sleep 6
cd "$D" && nohup ./pull.sh > /dev/null 2>&1 &
sleep 10

code_at(){ curl -s -m 15 -o /dev/null -w '%{http_code}' "http://127.0.0.1:8080$1"; }
OK=1
for u in /healthz / /admin /sitemap.txt; do
  C=$(code_at "$u")
  [ "$C" = "200" ] || { echo "  $u answered $C"; OK=0; }
done

echo
if [ "$OK" = "1" ]; then
  echo "done. the site is up and the phone now updates itself."
  echo "the copy of the previous version is in $D/.before-install"
else
  echo "the site is not answering on every address yet."
  echo "wait half a minute and open https://bezyevski.com once."
  echo "if it is still wrong, the previous version is in $D/.before-install"
fi
echo "updater loops running: $(pgrep -fc 'srv/pull.sh')"
