// Public school photos and the student's own profile cover have separate lifetimes.
let photos=null;
function commonsPhotos(pages){
  const result=[];
  for(const {title,imageinfo} of pages){
    const info=imageinfo?.[0],meta=info?.extmetadata;
    if(!info||!meta||!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(info.thumburl)||
      !/^File:.{1,235}\.jpe?g$/i.test(title)||info.width<750||info.width<info.height*1.18||
      /portrait|flag|logo|map of|emblem|seal of|stamp|coat of arms|group photo|graduation|lecture|award/i.test(title))continue;
    const license=meta.LicenseShortName?.value||'',author=(meta.Artist?.value||'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').trim();
    if(!/^(CC (?:BY|BY-SA|0)|CC0|Public domain)/i.test(license)||!author||author.length>140)continue;
    result.push({title,src:info.thumburl,author,license});
  }
  const score=p=>/campus|university|library|building|hall|garden|学院|大学|校园/i.test(p.title)?1:0;
  return result.sort((a,b)=>score(b)-score(a)).slice(0,6);
}
function activeCover(){
  const w=profile.work,items=photos?.items||[];
  const cover=items.find(p=>p.title===w.photoChoice)||(photos?.loading&&w.photoChoice?null:items[0]);
  const src=w.photo||cover?.src;
  return {w,items,cover,src};
}
function campusCover(){
  const {w,items,cover,src}=activeCover();
  const credit=w.photo?'My photo':cover?`<a href="https://commons.wikimedia.org/wiki/${encodeURIComponent(cover.title)}" target="_blank" rel="noopener noreferrer">${esc(cover.author)} · ${esc(cover.license)} ↗</a>`:'Campus illustration';
  return `${src?`<img class="school-photo" alt="${w.photo?'Your campus photo':esc(cover.title.slice(5))}" src="${esc(src)}">`:''}
    <div class="cover-copy"><span class="eyebrow">${esc(profile.country)} · Year ${profile.year}</span><h2>${esc(profile.school)}</h2><p>${esc(profile.major)}</p></div>
    <div class="cover-tools"><small>${credit}</small><div>
    ${w.photo?'<button data-action="forgetPhoto">Remove photo</button>':items.length>1?`<button data-action="nextPhoto">Next photo ${icon('right',14)}</button>`:
      !items.length&&!photos?.loading?'<button data-action="findPhoto">Find school photos</button>':''}
    <button data-action="addPhoto">${icon('plus',14)}My photo</button>
    <input type="file" accept="image/jpeg,image/png,image/webp" hidden id="campus-file"></div></div>`;
}
function refreshCover(){
  const target=$('.campus-hero');
  if(!target||!profile||route!=='campus'||editing)return;
  const previous=target.querySelector?.('.school-photo');
  if(previous?.src&&previous.src===activeCover().src){
    const template=document.createElement('template');
    template.innerHTML=campusCover();
    target.querySelector('.cover-tools').replaceWith(template.content.querySelector('.cover-tools'));
    return;
  }
  target.innerHTML=campusCover();
  watchCover();
}
function watchCover(){
  const img=$('.school-photo');
  if(!img||img.dataset.watched)return;
  img.dataset.watched='true';
  const source=photos;
  const ready=()=>img.classList.add('ready');
  const failed=()=>{
    if(!img.isConnected||source!==photos||!source||profile?.work.photo)return;
    source.items=source.items.filter(p=>p.src!==img.src);
    refreshCover();
  };
  if(img.complete)return img.naturalWidth?ready():failed();
  img.addEventListener('load',ready,{once:true});
  img.addEventListener('error',failed,{once:true});
}
async function loadCampusPhotos(force=false){
  watchCover();
  if(profile.work.photo||!force&&(photos||!profile.work.daily||isFile())||!window.location)return;
  const state=photos={items:[],loading:true};
  const school=profile.school.replace(/["|]/g,' ').trim();
  const hit=/^HIT$|harbin institute of technology|哈尔滨工业大学|哈工大/i.test(school)&&!/shenzhen|weihai|深圳|威海/i.test(school);
  if(hit)state.items.push({src:'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Main_Building_HIT.jpg/1280px-Main_Building_HIT.jpg',title:'File:Main Building HIT.jpg',author:'Mike hangzhou',license:'CC BY-SA 4.0'});
  refreshCover();
  try{
    const query=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrnamespace:'6',gsrlimit:'20',
      gsrsearch:'"'+(hit?'Harbin Institute of Technology':school)+'" filetype:bitmap',prop:'imageinfo',iiprop:'url|size|extmetadata',
      iiextmetadatafilter:'Artist|LicenseShortName',iiurlwidth:'1280'});
    const response=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{credentials:'omit',signal:AbortSignal.timeout(9500)});
    const data=await response.json();
    state.items.push(...commonsPhotos(Object.values(data.query?.pages||{})).filter(c=>c.title!==state.items[0]?.title));
  }catch{/* Keep the illustrated campus available offline. */}
  state.loading=false;
  if(photos===state){
    refreshCover();
    if(force&&!state.items.length)toast('No school photos available. You can add a campus photo from your device.');
  }
}
async function chooseCampusPhoto(input){
  const file=input.files?.[0],owner=profile;
  if(!file)return;
  input.value='';
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)return toast('Choose a JPEG, PNG or WebP photo under 12 MB.');
  let image;
  try{
    image=await createImageBitmap(file);
    if(profile!==owner||editing)return;
    const canvas=document.createElement('canvas');
    let scale=Math.min(1,1500/image.width,1100/image.height),photo;
    do{
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      photo=canvas.toDataURL('image/jpeg',.83);scale*=.8;
    }while(photo.length>185000);
    if(!photo.startsWith('data:image/jpeg;base64,'))throw new Error();
    profile.work.photo=photo;
    persist();refreshCover();toast('Campus cover updated.');
  }catch{toast('Couldn’t read that picture. Try a different photo.');}
  finally{image?.close();}
}
function campusAction(action){
  if(action==='addPhoto')$('#campus-file').click();
  else if(action==='findPhoto')loadCampusPhotos(true);
  else if(action==='nextPhoto'&&photos?.items.length){
    const i=photos.items.findIndex(p=>p.title===profile.work.photoChoice);
    profile.work.photoChoice=photos.items[(Math.max(i,0)+1)%photos.items.length].title;
    persist();refreshCover();$('.cover-tools button')?.focus();
  }else if(action==='forgetPhoto'){
    profile.work.photo='';persist();refreshCover();loadCampusPhotos();
  }else return false;
  return true;
}
