#!/data/data/com.termux/files/usr/bin/bash
# Restarts the site's server process. Safe to run at any time.
# Needed once because an older process kept running after an update and the
# new server code never took effect.
D="$HOME/srv"
cd "$D" || { echo "no $D"; exit 1; }

echo "what is running now:"
pgrep -af "server.js" || echo "  (nothing matched)"

pkill -f "node server.js"       2>/dev/null
pkill -f "node .*srv/server.js" 2>/dev/null
pkill -f "srv/server.js"        2>/dev/null
sleep 4

if [ "$(curl -s -m 8 -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/healthz)" != "200" ]; then
  echo "starting the server"
  nohup node server.js >> "$D/server.log" 2>&1 &
  sleep 6
fi

echo
echo "health: $(curl -s -m 10 http://127.0.0.1:8080/healthz)"
echo "running: $(pgrep -cf 'server.js') process(es)"
