// Appended to the pinned PDF.js worker at build time. No script or network loads.
Math.sumPrecise??=numbers=>Array.from(numbers).reduce((a,b)=>a+b,0);
const timetableMaps=__CMAPS__;
async function readTimetablePdf(bytes){
  const handler={send(){},async sendWithPromise(action,{kind,filename}){
    if(action==='FetchBinaryData'&&kind==='cMapUrl'&&Object.hasOwn(timetableMaps,filename)){
      return Uint8Array.from(atob(timetableMaps[filename]),c=>c.charCodeAt(0));
    }
    throw new Error('Missing PDF resource');
  }};
  const manager=new LocalPdfManager({source:new Uint8Array(bytes),handler,docId:'planner',enableXfa:false,
    evaluatorOptions:{isEvalSupported:false,useWasm:false,ignoreErrors:true,disableFontFace:true,useSystemFonts:true,
      isOffscreenCanvasSupported:false,isImageDecoderSupported:false,useWorkerFetch:false,cMapPacked:true}});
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
      pages.push(items);
    }
    return pages;
  }finally{manager.terminate();}
}
if(typeof self!=='undefined')self.addEventListener('message',async ({data})=>{
  if(!(data?.bytes instanceof ArrayBuffer))return;
  try{self.postMessage({pages:await readTimetablePdf(data.bytes)});}
  catch(e){self.postMessage({error:e.name==='PasswordException'?'This PDF needs a password. Choose an unlocked copy.':e instanceof RangeError?'Choose a shorter timetable (up to 20 pages).':'Couldn’t read this PDF. Try exporting a text PDF or paste the timetable below.'});}
});
