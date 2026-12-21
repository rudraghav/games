#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/../../.."
exec backend/.venv/bin/python -B scripts/verify.py party-rls
