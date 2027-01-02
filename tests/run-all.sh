#!/bin/sh
# Runs every check that needs no browser, independent parts at the same time.
cd "$(dirname "$0")/.." || exit 1
logs=$(mktemp -d)
pids=""
run() { name=$1; shift; "$@" > "$logs/$name.txt" 2>&1 & pids="$pids $!"; }
run rules node --no-warnings --test tests/rules.test.mjs
run ice node --no-warnings --test tests/ice-memory.test.mjs
run routes node --no-warnings --test tests/challenge-routes.test.mjs
run hammer node --no-warnings --test tests/one-or-the-hammer.test.mjs
run timing node --no-warnings --test tests/sweep-timing.test.mjs
run calls node --no-warnings --test tests/call-your-contact.test.mjs
run trap node --no-warnings --test tests/lane-trap.test.mjs
run views node --no-warnings --test tests/last-stone-views.test.mjs
run club node --no-warnings --test --test-name-pattern="club" tests/full-match.test.mjs
run quick-a node --no-warnings --test --test-name-pattern="seed 2[12]" tests/full-match.test.mjs
run quick-b node --no-warnings --test --test-name-pattern="seed 23" tests/full-match.test.mjs
failed=0
for pid in $pids; do wait "$pid" || failed=1; done
grep -hE "^(not ok|ok|# (unswept|take-out|swept|left|double:|polished|fresh|route|lane|club|quick|of 9|timing|call|trap|after))|Error" "$logs"/*.txt
rm -r "$logs"
exit $failed
