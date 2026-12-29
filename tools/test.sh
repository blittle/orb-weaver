#!/bin/sh
# Run every test in default and release modes, with the slow groups in parallel.
# The slow tests run as compiled code with 64 seeds, because Blood's interpreter
# takes most of a minute on them. Plain `blood test` still runs them there with 8.
# Fails if any group fails or if the groups together miss a test.
set -u
cd "$(dirname "$0")/.." || exit 1
blood check || exit 1
out=$(mktemp -d) || exit 1
trap 'rm -rf "$out"' EXIT
# Blood queues runs that share a temp folder, so each group gets its own.
run() { name=$1; shift; mkdir "$out/tmp_$name"; TMPDIR="$out/tmp_$name" blood test "$@" > "$out/$name" 2>&1 & }
want=$(cat src/*_tests.blood | grep -c '^test "')

run quick --skip-tag slow,prey,duel,rules,build,life
run push --engine native --seeds 0:64 --tag slow -k "no thread pushes"
run finite --engine native --seeds 0:64 --tag slow -k "everything stays finite"
run energy --engine native --seeds 0:64 --tag slow -k "energy trends down"
run same --engine native --seeds 0:64 --tag slow -k "same inputs"
run selfbreak --engine native --seeds 0:64 --tag slow -k "breaks by itself"
run modest --engine native --seeds 0:64 --tag slow -k "holds a modest load"
run nudged --engine native --seeds 0:64 --tag slow -k "nudged web"
run prey --seeds 0:24 --tag prey
run books --engine native --tag duel -k "honest books"
run mirror --engine native --tag duel -k "mirrored play"
run bots --engine native --tag duel -k "bot matches"
run rules --engine native --tag rules
run build --engine native --tag build
run life --engine native --tag life
run release --release --skip-tag duel
run release_books --release --tag duel -k "honest books"
run release_bots --release --tag duel -k "bot matches"
run release_mirror --release --tag duel -k "mirrored play"
wait

fail=0
total=0
released=0
for f in quick push finite energy same selfbreak modest nudged prey books mirror bots rules build life release release_books release_bots release_mirror; do
  line=$(grep 'picked=' "$out/$f" | tail -1)
  passed=$(printf '%s' "$line" | sed -n 's/.*passed=\([0-9]*\).*/\1/p')
  echo "$f: $line"
  case "$line" in "ok "*) ;; *) fail=1; cat "$out/$f" ;; esac
  case "$f" in
    release*) released=$((released + ${passed:-0})) ;;
    *) total=$((total + ${passed:-0})) ;;
  esac
done
[ "$released" -eq "$want" ] || { echo "release mode ran $released of $want tests"; fail=1; }
[ "$total" -eq "$want" ] || { echo "default mode ran $total of $want tests"; fail=1; }
[ "$fail" -eq 0 ] && echo "all $want tests passed in both modes"
exit "$fail"
