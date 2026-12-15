// Appended to the pinned PDF.js worker at build time. No script or network loads.
Math.sumPrecise??=numbers=>Array.from(numbers).reduce((a,b)=>a+b,0);
const timetableMaps=__CMAPS__;
async function readTimetablePdf(bytes,scans=null){
  const handler={send(){},async sendWithPromise(action,{kind,filename}){
    if(action==='FetchBinaryData'&&kind==='cMapUrl'&&Object.hasOwn(timetableMaps,filename)){
      return Uint8Array.from(atob(timetableMaps[filename]),c=>c.charCodeAt(0));
    }
    throw new Error('Missing PDF resource');
  }};
  const manager=new LocalPdfManager({source:new Uint8Array(bytes),handler,docId:'planner',enableXfa:false,
    evaluatorOptions:{isEvalSupported:false,useWasm:false,ignoreErrors:true,disableFontFace:true,useSystemFonts:true,
      isOffscreenCanvasSupported:false,isImageDecoderSupported:false,useWorkerFetch:false,cMapPacked:true,maxImageSize:20000000}});
  try{
    try{await manager.initDocument(false);}catch(err){
      if(err.name!=='XRefParseException')throw err;
      await manager.initDocument(true);
    }
    const count=await manager.ensureDoc('numPages'),pages=[];
    if(count>20)throw new RangeError();
    let length=0;
    for(let i=0;i<count;i++){
      const page=await manager.getPage(i),items=[];
      const sink={desiredSize:1,ready:Promise.resolve(),enqueue(chunk){
        for(const item of chunk.items){
          if(!item.str?.trim())continue;
          length+=item.str.length;
          if(length>60000||items.length>6000)throw new RangeError();
          const [, , , ,x,y]=item.transform;
          items.push({x,y,w:item.width,s:item.str.trim()});
        }
      }};
      await page.extractTextContent({handler,task:new WorkerTask('planner'),sink,includeMarkedContent:false,disableNormalization:false});
      if(scans&&items.map(t=>t.s).join('').length<180&&!items.some(t=>/\d[:：]\d\d\s*[-~–]|\d\s*节|weeks?\s*\d+\s*-/i.test(t.s))){
        const raster=await readEmbeddedPage(page,handler,i);
        if(raster){
          if(scans.length>=6||scans.reduce((n,s)=>n+s.data.byteLength,0)+raster.data.byteLength>80000000)
            throw new RangeError();
          scans.push({...raster,page:i});
        }
      }
      pages.push(items);
    }
    return pages;
  }finally{manager.terminate();}
}
// Decode large scan images through PDF.js. Small logos never go to OCR.
async function readEmbeddedPage(page,base,index){
  let raster;
  const pending=new Set(),seen=new Set();
  const handler={...base,
    send(action,packet){
      if(!['obj','commonobj'].includes(action)||packet.at(-2)!=='Image')return;
      seen.add(packet[0]);pending.delete(packet[0]);
      const image=packet.at(-1);
      if(image?.data&&image.width*image.height>=80000&&(!raster||image.width*image.height>raster.width*raster.height))
        raster={width:image.width,height:image.height,data:image.data,kind:image.kind};
    },
    sendWithPromise(action,data){
      if(action==='commonobj')return Promise.resolve(null);
      return base.sendWithPromise(action,data);
    }};
  const sink={desiredSize:1,ready:Promise.resolve(),enqueue(chunk){
    for(const args of chunk.argsArray||[]){
      const key=args?.[0];
      if(typeof key==='string'&&key.includes('img_')&&!seen.has(key))pending.add(key);
    }
  }};
  try{
    await page.getOperatorList({handler,sink,task:new WorkerTask('scan'),intent:2,cacheKey:'scan'+index});
    for(let i=0;pending.size&&i<100;i++)await new Promise(resolve=>setTimeout(resolve,15));
  }catch{}
  return raster;
}
if(typeof self!=='undefined')self.addEventListener('message',async ({data})=>{
  if(!(data?.bytes instanceof ArrayBuffer))return;
  try{
    const scans=[],pages=await readTimetablePdf(data.bytes,data.includeScans?scans:null);
    self.postMessage({pages,scans},scans.map(s=>s.data.buffer));
  }
  catch(e){self.postMessage({error:e.name==='PasswordException'?'This PDF needs a password. Choose an unlocked copy.':e instanceof RangeError?'Choose a shorter timetable (up to 20 pages).':'Couldn’t read this PDF. Try exporting a text PDF or paste the timetable below.'});}
});
