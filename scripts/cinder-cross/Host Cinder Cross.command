#!/bin/zsh
# Start only when the host chooses to share a run on a trusted private network.
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export HOST="${CINDER_HOST:-$(/usr/sbin/ipconfig getifaddr en0 || true)}"
if [[ -z "$HOST" ]]; then
  echo 'Connect this Mac to Wi-Fi or start server.mjs with HOST set to a private IPv4 address.'
  exit 1
fi
echo 'Share the address below with your group on this Wi-Fi. Anyone on the network with the address can join.'
echo 'Open the address, press Join LAN, then start when everyone has joined. Control-C stops hosting.'
exec node ./server.mjs
