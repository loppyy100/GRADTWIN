#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
if [[ ! -f GradTwin.html ]]; then npm run build; fi
if [[ ! -f .env.local && -t 0 && -z "${KIMI_API_KEY:-}" && -z "${MOONSHOT_API_KEY:-}" ]]; then
  printf 'GradTwin   •   Kimi setup\n1   Mainland China\n2   International\n3   Start without AI\n'
  read -r -p 'Platform for your API key [1]: ' platform
  case "$platform" in
    2) export KIMI_REGION=global ;;
    3) ;;
    1|'') export KIMI_REGION=cn ;;
    *) echo 'Choose 1, 2 or 3.'; exit 1 ;;
  esac
  if [[ "$platform" != 3 ]]; then
    read -r -s -p 'Kimi API key (hidden, for this run only): ' KIMI_API_KEY
    printf '\n'
    export KIMI_API_KEY
  fi
fi
exec node --env-file-if-exists=.env.local server.mjs
