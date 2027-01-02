#!/bin/sh
cd "$(dirname "$0")" || exit 1
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
export PATH
if ! command -v node >/dev/null 2>&1; then
  echo "Reel Studio needs Node.js 24 LTS (24.15 or newer). Install the LTS version from https://nodejs.org/en/download and open this file again."
elif node scripts/launcher.mjs; then
  exit 0
fi
if [ -t 0 ]; then
  printf 'Press Return to close this window. '
  read -r answer
fi
exit 1
