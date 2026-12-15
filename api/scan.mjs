import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const helper=fileURLToPath(new URL('../scripts/scan.py',import.meta.url));
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
let reading=false;
export async function scanRequest(request){
  const url=new URL(request.url);
  if(request.method!=='POST'||!['localhost','127.0.0.1'].includes(url.hostname)||
    request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/octet-stream')
    return reply({error:'Open GradTwin on this laptop to read a scan.'},403);
  if(reading)return reply({error:'Another scan is still running. Try again shortly.'},429);
  const bytes=Buffer.from(await request.arrayBuffer());
  if(bytes.length>12582912)return reply({error:'Choose a file under 12 MB.'},413);
  reading=true;
  try{
    const output=await new Promise((resolve,reject)=>{
      const job=execFile('python3',['-I',helper],{env:{PATH:process.env.PATH,LANG:'C.UTF-8'},timeout:44000,maxBuffer:2000000},(e,out)=>e?reject(e):resolve(out));
      job.stdin.on('error',()=>{});
      job.stdin.end(bytes);
    });
    const result=JSON.parse(output);
    return reply(result,result.error?422:200);
  }catch{
    return reply({error:'Scan unavailable. Check Python 3, Poppler and Tesseract on this laptop, or paste text.'},503);
  }finally{reading=false;}
}


export const GET = (request) => scanRequest(request);
export const POST = (request) => scanRequest(request);
