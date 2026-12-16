import {networkInterfaces} from 'node:os';
import {scanRequest} from './api/scan.mjs';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {discoverRequest} from './api/discover.mjs';
import {kimiRequest,gmailConfig} from './api/kimi.mjs';

const page = new URL('./GradTwin.html',import.meta.url);
const paths = new Set(['/','/GradTwin.html','/home','/twin','/planner','/grades','/roadmap','/library','/interview','/career','/resume','/panel','/campus','/admissions','/profile']);
export async function localRequest(request,env=process.env,transport=fetch) {
  const path=new URL(request.url).pathname;
  if(path==='/api/scan')return scanRequest(request);
  if (request.method==='GET' && paths.has(path)) return new Response(await readFile(page),{headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline' https://accounts.google.com/gsi/; script-src 'unsafe-inline' https://accounts.google.com/gsi/client; worker-src blob:; img-src data: blob: https://upload.wikimedia.org; font-src data:; connect-src 'self' https://commons.wikimedia.org https://photon.komoot.io https://accounts.google.com/gsi/ https://gmail.googleapis.com https://openidconnect.googleapis.com; frame-src blob: https://accounts.google.com/gsi/ https://www.openstreetmap.org; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  }});
  if(path==='/api/gmail'&&request.method==='GET')return gmailConfig(env);
  if(path==='/api/discover')return discoverRequest(request,env,transport);
  if(path==='/api/kimi')return kimiRequest(request,env,transport);
  return new Response('Not found',{status:404});
}

export function demoHosts(port,interfaces){
  if(!interfaces)try{interfaces=networkInterfaces();}catch{return [];}
  return [...new Set(Object.values(interfaces).flat().filter(item=>item.family==='IPv4'&&!item.internal&&
    /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(item.address)).map(item=>item.address+':'+port))];
}
export function start(port=Number(process.env.PORT||4173)) {
  const local='127.0.0.1:'+port;
  const demo=process.env.GRADTWIN_DEMO==='1';
  const guests=demo?demoHosts(port):[];
  const invite=randomBytes(16).toString('hex');
  const sessionKey=randomBytes(24).toString('hex');
  const server=createServer(async(req,res)=>{
    const host=req.headers.host;
    const remote=host!==local&&host!=='localhost:'+port;
    let scan;
    try{scan=new URL('http://'+host+req.url).pathname==='/api/scan';}catch{res.writeHead(400).end();return;}
    if(scan&&(remote||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))){
      res.writeHead(403).end();return;
    }
    if((remote&&!guests.includes(host))||!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(403).end();return;}
    if(remote){
      if(req.method==='GET'&&req.url==='/join/'+invite){
        res.writeHead(303,{Location:'/home','Set-Cookie':'gradtwin_demo='+sessionKey+'; HttpOnly; Path=/; SameSite=Lax','Referrer-Policy':'no-referrer','Cache-Control':'no-store'}).end();
        return;
      }
      if(!(req.headers.cookie||'').split(/;\s*/).includes('gradtwin_demo='+sessionKey)){
        res.writeHead(403,{'Content-Type':'text/plain'}).end('Open the latest judge invitation from the GradTwin host.');
        return;
      }
    }
    try{
      const data=[];
      let size=0;
      for await(const part of req) {
        size+=part.length;
        if(size>(scan?12582912:req.url==='/api/kimi'?3500000:512000)) {res.writeHead(413).end();return;}
        data.push(part);
      }
      // The demo server receives direct connections. Use the peer for its budget.
      const headers={...req.headers,'x-vercel-forwarded-for':req.socket.remoteAddress||'local'};
      const request=new Request('http://'+host+req.url,{method:req.method,headers,body:size?Buffer.concat(data):undefined});
      const result=await localRequest(request);
      res.writeHead(result.status,Object.fromEntries(result.headers)).end(Buffer.from(await result.arrayBuffer()));
    }catch{res.writeHead(400).end();}
  });
  server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'GradTwin port already in use. Close the old server or choose another PORT.':'Could not open the local server ('+e.code+').');process.exitCode=1;});
  server.listen(port,guests.length?'0.0.0.0':'127.0.0.1',()=>{
    console.log('\nOpen http://'+local+'/home');
    if(demo&&!guests.length)console.log('No private IPv4 network found. Run the demo locally or connect to trusted Wi-Fi and restart.');
    if(guests.length){
      console.log('Share only the invitation for your trusted Wi-Fi network. Use fictional data over local HTTP.');
      for(const host of guests) console.log('Judge link   http://'+host+'/join/'+invite);
    }
    console.log('Keep this terminal open. Press Ctrl+C to stop.\n');
  });
  return server;
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) start();
