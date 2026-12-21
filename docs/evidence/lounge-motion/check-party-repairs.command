#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/../../.."
backend/.venv/bin/python -I -B docs/evidence/lounge-motion/remaining_games.py --run --repair
exec backend/.venv/bin/python -B scripts/verify.py party-rls
