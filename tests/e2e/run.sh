#!/bin/sh
# Serves the app on localhost:8765 and runs the browser tests (needs Python 3 and Node with Playwright + Chromium).
cd "$(dirname "$0")/../.." || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 & server=$!
sleep 1; status=0
for f in tests/e2e/*.e2e.cjs; do echo "== $f"; node "$f" || status=1; done
kill $server; exit $status
