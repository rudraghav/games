#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/../../.."
exec backend/.venv/bin/python -I -B docs/evidence/lounge-motion/remaining_games.py --run
