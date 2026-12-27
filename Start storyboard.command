#!/bin/zsh -l
cd "$(dirname "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node server.js --open
