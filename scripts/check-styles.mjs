// Optional development check for GradTwin's own bundled CSS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import parseSelector from 'postcss-selector-parser';
const html=readFileSync(new URL('../GradTwin.html',import.meta.url),'utf8');
const css=html.split('<style>')[1].split('</style>')[0]
  .replace(/url\([^)]+\)/g,'url(asset)').replace(/\/\*[^]*?\*\//g,'');
let count=0,level=0;
for(const token of css.match(/[{}]/g)){
  level+=token==='{'?1:-1;
  assert.ok(level>=0,'Unexpected closing brace');
}
assert.equal(level,0,'Unclosed CSS block');
for(const text of css.split('{').slice(0,-1)){
  const selector=text.split('}').at(-1).trim();
  if(selector.startsWith('@')||/^(from|to|\d+%)$/.test(selector))continue;
  assert.ok(selector.length>0&&selector.length<1024,'Invalid selector length');
  parseSelector().astSync(selector);
  count++;
}
const variables=new Set(Array.from(css.matchAll(/(--[\w-]+)\s*:/g),match=>match[1]));
variables.add('--value'); // Résumé completion percentage supplied by the rendered page.
for(const [,v] of css.matchAll(/var\((--[\w-]+)\)/g))assert.ok(variables.has(v),'Missing property '+v);
console.log('Parsed '+count+' selector groups and checked custom properties.');

