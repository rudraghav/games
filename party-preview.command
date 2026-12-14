#!/bin/sh
# Finder starts with a small PATH and an unrelated working directory.
set -eu
cd "$(dirname "$0")"
PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin
export PATH
exec ./backend/.venv/bin/python -I -B scripts/party_preview.py "$@"
