import {existsSync,mkdirSync,writeFileSync,readFileSync,cpSync,renameSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const read = path => readFileSync(path,'utf8');
const asset = path => readFileSync(path,'base64');
const cmapDir='vendor/pdfjs/cmaps/';
const maps=Object.fromEntries(readdirSync(cmapDir).filter(n=>n.endsWith('.bcmap')).map(n=>[n,asset(cmapDir+n)]));
const pdfWorker=gzipSync(read('vendor/pdfjs/pdf.worker.min.mjs')+'\n'+read('src/pdf-reader.js').replace('__CMAPS__',()=>JSON.stringify(maps))).toString('base64');
const model = read('src/countries.js').replace(/^export .*;$/gm,'')+'\n'+read('src/model.js')+'\n'+read('src/work.js')+'\n'+read('src/discovery.js').replace(/^(?:import|export) .*;$/gm,'')+'\n'+read('src/evidence.js').replace(/^export /gm,'')+'\n'+read('src/schedule-schema.js').replace(/^export .*;$/gm,'');
const shell = read('src/shell.html')
  .replace('__STYLE__',()=>['style','pages','lofi','path','paper','plus','journey','desk','day','student'].map(name=>read('src/'+name+'.css')).join('\n'))
  .replace('__STAGE__',()=>read('src/paper-stage.html'))
  .replace('__PAPER__',()=>asset('assets/desk-paper.svg'))
  .replace('__FONT__',()=>asset('assets/AdwaitaSans.ttf'))
  .replace('__HAND__',()=>asset('assets/GrapeNuts-Regular.ttf'))
  .replace('__NIGHT__',()=>asset('assets/study-night.webp'))
  .replace('__DAY__',()=>asset('assets/study-day.webp'))
  .replace('__CAMPUS__',()=>asset('assets/campus-garden.webp'))
  .replace('__LICENSE__',()=>['assets/Adwaita-LICENSE.txt','assets/GrapeNuts-OFL.txt','vendor/pdfjs/LICENSE',cmapDir+'LICENSE'].map(read).join('\n'));
const html = local => shell.replace('__JS__',()=>[
  '"use strict";','const local = '+local+';',model,local?read('src/device.js'):'',
  read('src/icons.js'),read('src/beats.js'),read('src/room.js'),read('src/study.js'),read('src/resources.js'),read('src/preload.js'),read('src/search.js'),
  read('src/progress.js'),read('src/desk.js'),read('src/campus.js'),read('src/sheets.js'),read('src/timetable.js').replace('__PDF_WORKER__',()=>pdfWorker),
  read('src/today.js'),read('src/admissions.js'),read('src/career.js'),
  read('src/path.js'),read('src/grades.js'),read('src/feed.js'),read('src/mode.js'),read('src/roadmap.js'),read('src/interview.js'),read('src/library.js').replace('__READING__',()=>asset('assets/overfitting.pdf')),read('src/mail.js'),read('src/pages.js'),read('src/paper.js'),read('src/app.js')
].join('\n'));
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
// Source releases can build and test the Worker without a host's project ID.
const hosting='.openai/hosting.json';
if(existsSync(hosting))cpSync(hosting,'dist/'+hosting);
else writeFileSync('dist/'+hosting,JSON.stringify({d1:'DB'}));
cpSync('drizzle','dist/.openai/drizzle',{recursive:true});
// Each Vercel module exports its own HTTP verbs. The combined Worker has a single router.
const workerAPI=name=>read('api/'+name+'.mjs').replace(/^(?:import .*|export const (?:GET|POST) = .*);$/gm,'');
const providers=read('src/provider-cache.js').replace(/^export .*;$/gm,'');
writeFileSync('dist/server/index.js',[model,providers,workerAPI('kimi'),workerAPI('discover'),
  read('worker/index.js').replace('__PAGE__',()=>JSON.stringify(html(false)))].join('\n'));
const standalone=html(true);
// Publish the complete document in one step for the running demo server.
writeFileSync('dist/GradTwin.build',standalone);
renameSync('dist/GradTwin.build','GradTwin.html');
writeFileSync('GradTwin-preview.html',standalone.replace('<html lang="en">','<html lang="en" data-preview="sample">'));
console.log('Created GradTwin.html, GradTwin-preview.html and dist/server/index.js');
