#!/usr/bin/env bash
set -eu
set +x
cd "$(dirname "$0")/.."
if [[ ! -t 0 ]]; then
  printf 'Run npm run setup from an interactive terminal.\n' >&2
  exit 1
fi
umask 077
printf 'GradTwin · Private server setup\n1   Mainland China\n2   International\n'
read -r -p 'Platform for your Kimi API key [1]: ' platform
case "$platform" in
  2) export KIMI_REGION=global ;;
  1|'') export KIMI_REGION=cn ;;
  *) echo 'Choose 1 or 2.'; exit 1 ;;
esac
printf 'Paste with Ctrl+Shift+V. Nothing will appear while you type.\n'
read -r -s -p 'Kimi API key (hidden, Enter keeps existing): ' NEW_KIMI
printf '\n'
read -r -s -p 'Tavily API key (hidden, optional, Enter keeps existing): ' NEW_TAVILY
printf '\n'
read -r -p 'Google web client ID for Gmail (optional, Enter keeps existing): ' NEW_GOOGLE_CLIENT_ID
export NEW_KIMI NEW_TAVILY NEW_GOOGLE_CLIENT_ID
node --input-type=module <<'NODE'
import {parseEnv} from 'node:util';
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
const path='.env.local';
const old=existsSync(path)?parseEnv(readFileSync(path,'utf8')):{};
const entries={
  PRELOAD_ENABLED:old.PRELOAD_ENABLED||'true',
  KIMI_REGION:process.env.KIMI_REGION,
  KIMI_API_KEY:process.env.NEW_KIMI.trim()||old.KIMI_API_KEY||'',
  TAVILY_API_KEY:process.env.NEW_TAVILY.trim()||old.TAVILY_API_KEY||'',
  GOOGLE_CLIENT_ID:process.env.NEW_GOOGLE_CLIENT_ID.trim()||old.GOOGLE_CLIENT_ID||''
};
if(entries.GOOGLE_CLIENT_ID&&!/^[\w-]+\.apps\.googleusercontent\.com$/.test(entries.GOOGLE_CLIENT_ID)){
  console.error('Use the Google web client ID ending in .apps.googleusercontent.com. No changes made.');
  process.exit(1);
}
for(const value of Object.values(entries)) {
  if(!/^[a-zA-Z0-9._-]*$/.test(value)){
    console.error('Unexpected characters. Paste just the key, with no quotes or spaces. Nothing was changed.');
    process.exit(1);
  }
}
const temp=path+'.'+process.pid;
writeFileSync(temp,Object.entries(entries).map(([k,v])=>k+'='+v+'\n').join(''),{flag:'wx',mode:0o600});
renameSync(temp,path);
console.log('Saved server settings privately in .env.local.');
console.log('Kimi '+(entries.KIMI_API_KEY?'configured':'not configured')+' · Tavily '+(entries.TAVILY_API_KEY?'configured':'not configured'));
console.log('Gmail '+(entries.GOOGLE_CLIENT_ID?'configured':'manual handoff'));
console.log('Start or restart GradTwin with npm start. For a trusted local network use npm run demo.');
NODE
