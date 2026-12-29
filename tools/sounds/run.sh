#!/bin/sh
# Runs the sound model's tools, keeping everything in .sound-lab.
#   run.sh login              sign in to Hugging Face
#   run.sh make [takes] [name ...]   make sounds for web/listen.html
set -e
root=$(cd "$(dirname "$0")/../.." && pwd); lab="$root/.sound-lab"; bin="$lab/code/.venv/bin"
export HF_HOME="$lab/hf" HF_HUB_DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 PYTHONDONTWRITEBYTECODE=1
case "$1" in
  login) exec "$bin/hf" auth login ;;
  who) exec "$bin/hf" auth whoami ;;
  make) shift; exec "$bin/python" "$root/tools/sounds/generate.py" "$root/tools/sounds/prompts.json" "$root/web/audio/test" "$@" ;;
  *) echo "Use: run.sh login | who | make [takes] [name ...]"; exit 1 ;;
esac
