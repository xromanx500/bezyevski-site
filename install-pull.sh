#!/data/data/com.termux/files/usr/bin/bash
# One-time install of the automatic updater. Safe to run twice.
set -e
RAW="https://raw.githubusercontent.com/xromanx500/bezyevski-site/main"
D="$HOME/srv"
B="$HOME/.termux/boot/start-bezyevski.sh"

cd "$D"
curl -sfL -m 60 "$RAW/pull.sh" -o pull.sh.new
grep -q 'REPO_TAR=' pull.sh.new || { echo "download looks wrong - nothing changed"; exit 1; }
mv pull.sh.new pull.sh
chmod +x pull.sh

# start it at boot, next to the server, the tunnel and the watchdog
if [ -f "$B" ] && ! grep -q 'pull.sh' "$B"; then
  printf 'sleep 5\nnohup ./pull.sh > /dev/null 2>&1 &\n' >> "$B"
  echo "added to the boot script"
fi

pkill -f "srv/pull.sh" 2>/dev/null || true
sleep 1
cd "$D" && nohup ./pull.sh > /dev/null 2>&1 &
sleep 2
echo "running: $(pgrep -fc 'srv/pull.sh') updater loop(s)"
echo "done - the phone now updates itself."
