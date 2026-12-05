#!/usr/bin/env bash
# API & security smoke tests. Usage: bash tests/api-smoke.sh http://localhost:8000
set -u
B="${1:-http://localhost:8000}"
pass=0; fail=0
t() { if eval "$2"; then echo "PASS $1"; pass=$((pass+1)); else echo "FAIL $1"; fail=$((fail+1)); fi; }
code() { curl -s -o /dev/null -w "%{http_code}" "$@"; }

t "health ok"                    '[[ $(curl -s $B/api/health.php) == *"\"status\":\"ok\""* ]]'
t "health has no paths"          '! curl -s $B/api/health.php | grep -q "/home\|/var/\|public_html"'
t "invalid username 422"         '[[ $(code "$B/api/github-profile.php?username=../etc") == 422 ]]'
t "POST rejected 405"            '[[ $(code -X POST "$B/api/health.php") == 405 ]]'
t "body rejected 413"            '[[ $(code -X GET -H "Content-Length: 5" --data hello "$B/api/health.php") == 413 ]]'
t "counter returns SVG"          '[[ $(curl -s -o /dev/null -w "%{content_type}" "$B/api/visitor-counter.php?username=smoketest&peek=1") == image/svg+xml* ]]'
t "counter escapes label"        '! curl -s "$B/api/visitor-counter.php?username=smoketest&peek=1&label=%3Cscript%3E" | grep -q "<script"'
t "counter rejects bad colour"   '! curl -s "$B/api/visitor-counter.php?username=smoketest&peek=1&color=%22%3E%3Cx" | grep -q "<x"'
t "counter no-cache headers"     'curl -s -D - -o /dev/null "$B/api/visitor-counter.php?username=smoketest&peek=1" | grep -qi "cache-control: max-age=0, no-cache"'
t "peek does not count"          '[[ $(curl -s "$B/api/views/smokepeek?format=json&peek=1") == *"\"views\":0"* ]]'
t "icon traversal 404"           '[[ $(code "$B/api/icon.php?slug=../../app/bootstrap") == 404 ]]'
t "icon serves svg"              '[[ $(code "$B/api/icon.php?slug=python&color=3776AB") == 200 ]]'
t "pages send CSP"               'curl -s -D - -o /dev/null $B/editor.php | grep -qi "content-security-policy: default-src .self."'
t "admin hidden when disabled"   '[[ $(code "$B/admin/login.php") == 404 || $(curl -s "$B/admin/login.php" | grep -c "Sign in\|Set up") -ge 1 ]]'
t "admin storage not public"     '[[ $(code "$B/storage/admin/settings.json") != 200 ]]'
t "optional: sign-in off by default"  '[[ $(code "$B/auth/github.php") == 404 ]]'
t "optional: profiles off by default"  '[[ $(code "$B/api/profiles.php") == 404 ]]'
t "optional: AI off by default"        '[[ $(code -X POST "$B/api/ai-suggest.php") == 404 ]]'
t "optional: no cookies by default"    '! curl -s -D - -o /dev/null "$B/api/me.php" | grep -qi set-cookie'
t "README endpoint validates input"    '[[ $(code "$B/api/github-readme.php?username=../x") == 422 ]]'
t "translations served"                '[[ $(code "$B/data/i18n/es.json") == 200 ]]'
t "data catalog served"          '[[ $(code "$B/data/technologies.json") == 200 ]]'
echo "$pass passed, $fail failed"; [[ $fail == 0 ]]
