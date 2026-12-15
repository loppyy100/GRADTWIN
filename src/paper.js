// A triangulated sheet. Each vertex keeps its original paper coordinates
// while the corners curl inward, leaving a compact, irregular folded ball.
function paperMesh(){
  const vertices=[],faces=[];
  const cols=9,rows=10;
  let seed=39;
  function rnd(){seed=(seed*16807)%2147483647;return seed/1073741824-1;}
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=(i+(i===0||i===cols?0:.28*rnd()))/cols;
    const v=(j+(j===0||j===rows?0:.28*rnd()))/rows;
    const a=(u-.5)*Math.PI*2+.27*rnd(),b=(v-.5)*Math.PI+.17*rnd();
    const r=31+7*rnd(),w=r*Math.cos(b);
    vertices.push({x:u*240,y:v*280,fold:[w*Math.sin(a),r*Math.sin(b),w*Math.cos(a)],
      ripple:rnd(),delay:.23*(1-Math.max(Math.abs(u-.5),Math.abs(v-.5))*2)});
    if(i&&j){
      const d=vertices.length-1,c=d-1,a=c-cols-1,b=a+1;
      if(rnd()>0)faces.push([a,b,c],[b,d,c]);
      else faces.push([a,b,d],[a,d,c]);
    }
  }
  return {vertices,faces};
}
const paperTiming={crush:540,flight:620,impact:1105,end:1430};
function paperPose(ms){
  const crush=Math.min(1,ms/paperTiming.crush);
  const t=Math.max(0,Math.min(1,(ms-paperTiming.crush)/paperTiming.flight));
  return {
    crush,t,x:260+247*t,
    // Constant horizontal velocity and a downward acceleration.
    y:180+145*t-685*t*(1-t),
    tilt:-7*Math.PI/180+crush*.47+t*5.2,
    roll:crush*.45+t*3.6
  };
}
function paperFacets(mesh,ms){
  const {crush,x,y,tilt,roll}=paperPose(ms);
  const ca=Math.cos(tilt),sa=Math.sin(tilt),cb=Math.cos(roll),sb=Math.sin(roll);
  const points=mesh.vertices.map(p=>{
    const k=Math.max(0,(crush-p.delay)/(1-p.delay));
    const f=k*k*(3-2*k),pleat=Math.sin(f*Math.PI)*p.ripple;
    const dx=(p.x-120)*(1-f)+p.fold[0]*f+14*pleat;
    const dy=(p.y-140)*(1-f)+p.fold[1]*f-11*pleat;
    const dz=p.fold[2]*f+38*pleat;
    const rx=dx*cb+dz*sb,z=dz*cb-dx*sb;
    const perspective=700/(700-z);
    return {x:x+(rx*ca-dy*sa)*perspective,y:y+(rx*sa+dy*ca)*perspective,z,source:p};
  });
  return mesh.faces.map(ids=>{
    const [a,b,c]=ids.map(i=>points[i]);
    const X=b.x-a.x,Y=b.y-a.y,Z=b.z-a.z,U=c.x-a.x,V=c.y-a.y,W=c.z-a.z;
    const nx=Y*W-Z*V,ny=Z*U-X*W,nz=X*V-Y*U;
    const side=nz>=0?1:-1;
    const light=side*(.81*nz-.44*nx-.4*ny)/(Math.hypot(nx,ny,nz)||1);
    return {a,b,c,depth:a.z+b.z+c.z,back:side<0,shade:Math.min(.68,(.83-light)*.46)*Math.min(crush*5,1)};
  }).sort((a,b)=>a.depth-b.depth);
}
function paintPaper(ctx,sheet,mesh,ms){
  ctx.setTransform(2,0,0,2,0,0);
  ctx.clearRect(0,0,640,400);
  if(ms>=paperTiming.crush+paperTiming.flight)return;
  for(const {a,b,c,back,shade} of paperFacets(mesh,ms)){
    // A subpixel overlap prevents gaps between adjacent textured facets.
    const centerX=(a.x+b.x+c.x)/3,centerY=(a.y+b.y+c.y)/3;
    const extend=(value,center)=>value+.05*(value-center);
    ctx.beginPath();
    ctx.moveTo(extend(a.x,centerX),extend(a.y,centerY));
    ctx.lineTo(extend(b.x,centerX),extend(b.y,centerY));
    ctx.lineTo(extend(c.x,centerX),extend(c.y,centerY));
    ctx.closePath();
    if(back){
      ctx.fillStyle='#fff2d4';ctx.fill();
    }else{
      const s=a.source,u=b.source.x-s.x,v=b.source.y-s.y,r=c.source.x-s.x,t=c.source.y-s.y;
      const det=u*t-r*v;
      const xx=((b.x-a.x)*t-(c.x-a.x)*v)/det,xy=((c.x-a.x)*u-(b.x-a.x)*r)/det;
      const yx=((b.y-a.y)*t-(c.y-a.y)*v)/det,yy=((c.y-a.y)*u-(b.y-a.y)*r)/det;
      ctx.save();ctx.clip();
      ctx.transform(xx,yx,xy,yy,a.x-s.x*xx-s.y*xy,a.y-s.x*yx-s.y*yy);
      ctx.drawImage(sheet,0,0,240,280);ctx.restore();
    }
    ctx.fillStyle=shade>0?'rgba(54,30,60,'+shade+')':'rgba(255,255,241,'+(-shade)+')';
    ctx.fill();
  }
}
let paperFrame,exitQueued=false;
function clearPaper(){
  if(paperFrame!=null)window.cancelAnimationFrame(paperFrame);
  paperFrame=null;exitQueued=false;
  splash.classList.remove('crumpling','landed');
  $('#skip-intro').hidden=true;
}
function finishIntro(){
  if(!exitQueued)return;
  clearTimeout(splashTimer);
  exitQueued=false;
  if(paperFrame!=null)window.cancelAnimationFrame(paperFrame);
  paperFrame=null;
  root.inert=false;
  splash.classList.add('done');
  splashTimer=setTimeout(()=>{splash.hidden=true;clearPaper();maybeTour();},280);
  content.querySelector('h1')?.focus({preventScroll:true});
}
function tossPaper(){
  exitQueued=true;
  const art=$('#notepage');
  if(!window.requestAnimationFrame||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!art?.naturalWidth){
    finishIntro();return;
  }
  try{
    const canvas=$('#folded'),ctx=canvas.getContext('2d');
    const sheet=document.createElement('canvas');
    sheet.width=720;sheet.height=840;
    sheet.getContext('2d').drawImage(art,0,0,720,840);
    const mesh=paperMesh();
    const start=performance.now();
    function frame(now){
      if(!exitQueued)return;
      const elapsed=Math.max(0,now-start);
      if(elapsed>=paperTiming.end){finishIntro();return;}
      paintPaper(ctx,sheet,mesh,elapsed);
      if(elapsed>=paperTiming.impact)splash.classList.add('landed');
      paperFrame=window.requestAnimationFrame(frame);
    }
    $('#skip-intro').hidden=false;
    splash.classList.add('crumpling');
    // A backgrounded tab can stop receiving animation frames.
    splashTimer=setTimeout(finishIntro,paperTiming.end+250);
    frame(start);
  }catch{finishIntro();}
}
