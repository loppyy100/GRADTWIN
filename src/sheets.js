// Timetables use only stored cell values. Never evaluate spreadsheet formulas or load relationships.
async function timetableArchive(bytes){
  const view=new DataView(bytes),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
  const decoder=new TextDecoder(),files=new Map();
  let end=bytes.byteLength-22,total=0;
  while(end>=0&&u32(end)!==0x06054b50)end--;
  if(end<0||u16(end+10)>4096)throw Error('Choose an unencrypted XLSX or ODS workbook.');
  for(let i=0,pos=u32(end+16);i<u16(end+10);i++){
    if(u32(pos)!==0x02014b50)throw Error('This workbook is incomplete.');
    const name=decoder.decode(new Uint8Array(bytes,pos+46,u16(pos+28)));
    if(/^(content\.xml|xl\/sharedStrings\.xml|xl\/worksheets\/sheet\d+\.xml)$/.test(name)){
      const offset=u32(pos+42),len=u32(pos+20),method=u16(pos+10),size=u32(pos+24);
      const start=offset+30+u16(offset+26)+u16(offset+28);
      if(![0,8].includes(method)||start+len>bytes.byteLength||size+total>16000000||files.size>=24)
        throw Error('Choose a smaller workbook or export the timetable sheet to CSV.');
      let data=new Uint8Array(bytes,start,len);
      if(method===8){
        const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        let write=0;data=new Uint8Array(size);
        for(;;){
          const part=await reader.read();if(part.done)break;
          if(write+part.value.length>size){await reader.cancel();throw Error('Invalid compressed worksheet.');}
          data.set(part.value,write);write+=part.value.length;
        }
        if(write!==size)throw Error('Incomplete worksheet.');
      }
      total+=data.length;
      const xml=decoder.decode(data);
      if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Export this workbook to CSV first.');
      files.set(name,new DOMParser().parseFromString(xml,'application/xml'));
    }
    pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
  }
  return files;
}
function delimitedRows(raw,separator){
  const rows=[];let quoted=false,field='',row=[];
  raw=raw.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')+'\n';
  for(let i=0;i<raw.length;i++){
    const c=raw[i];
    if(c==='"'&&quoted&&raw[i+1]==='"'){field+='"';i++;}
    else if(c==='"')quoted=!quoted;
    else if(!quoted&&(c===separator||c==='\n')){
      row.push(field.trim());field='';
      if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[];}
      if(row.length>128||rows.length>1200)throw Error('Export just the timetable cells to CSV.');
    }else field+=c;
  }
  return rows;
}
function sheetColumns(rows){
  const labels=[
    /^(?:week ?day|day|上课星期|星期|周几)$/i,/^(?:course(?: title| name)?|subject|class|module|课程|课程名|课程名称|科目)$/i,
    /^(?:start(?: time)?|开始(?:时间)?|上课时间)$/i,/^(?:end(?: time)?|finish|结束(?:时间)?|下课时间)$/i,
    /^(?:weeks?|teaching weeks?|周次|教学周|上课周次)$/i,/^(?:room|classroom|location|venue|教室|上课地点|地点)$/i,
    /^(?:teacher|instructor|professor|lecturer|任课教师|教师|老师)$/i,/^(?:periods?|time|time slot|节次|节数|时间)$/i,
    /^(?:course code|class no\.?|code|课程号|课号)$/i
  ];
  const lines=[];let columns;
  const hour=v=>/^(?:0?\.\d+|0)$/.test(v)?hourAt(Math.round(Number(v)*1440)):v;
  for(const row of rows){
    const indexes=labels.map(re=>row.findIndex(v=>re.test(v?.trim())));
    if(indexes[1]>=0&&indexes.filter(i=>i>=0).length>=2){columns=indexes;continue;}
    if(!columns){lines.push(row.join('\t'));continue;}
    const [d,name,start,end,w,room,teacher,p,number]=columns.map(i=>row[i]?.trim()||'');
    if(!name||timetableHeader(name))continue;
    const day=/^[1-7]$/.test(d)?classDays[Number(d)-1]:/^[一二三四五六日天]$/.test(d)?'周'+d:d;
    const weeks=w&&!weekText(w)?'Weeks '+w:w;
    const period=p&&/^\d{1,2}(?:\s*[-–~]\s*\d{1,2})?$/.test(p)?'Periods '+p:p;
    lines.push([day,number,name,period,start&&end?hour(start)+'-'+hour(end):end?'End '+hour(end):hour(start),
      weeks,room?'Room '+room:'',teacher?'Teacher '+teacher:''].filter(Boolean).join(' '));
  }
  return lines.join('\n');
}
async function workbookText(file){
  const bytes=await file.arrayBuffer(),all=[];
  if(new Uint8Array(bytes)[0]===0x50&&new Uint8Array(bytes)[1]===0x4b){
    const files=await timetableArchive(bytes);
    const elements=(node,tag)=>Array.from(node?.getElementsByTagNameNS('*',tag)||[]);
    const shared=elements(files.get('xl/sharedStrings.xml'),'si').map(n=>n.textContent);
    for(const [path,doc] of files){
      if(path.includes('sharedStrings'))continue;
      const ods=path==='content.xml',rows=[];
      for(const row of elements(doc,ods?'table-row':'row')){
        const line=[];
        for(const cell of elements(row,ods?'table-cell':'c')){
          let index=line.length;
          if(ods){
            const count=Math.min(128-index,+cell.getAttribute('table:number-columns-repeated')||1);
            for(let i=0;i<count;i++)line.push(cell.textContent.trim());
          }else{
            const col=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
            if(col)index=[...col].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
            if(index>127)continue;
            const type=cell.getAttribute('t'),v=elements(cell,'v')[0]?.textContent||'';
            line[index]=type==='s'?shared[+v]||'':type==='inlineStr'?elements(cell,'is')[0]?.textContent||'':v;
          }
        }
        if(line.some(Boolean))rows.push(line);
        if(rows.length>1200)throw Error('Choose just the timetable sheet.');
      }
      all.push(sheetColumns(rows));
    }
  }else{
    if(new Uint8Array(bytes)[0]===0xd0)throw Error('This older Excel workbook needs to be saved as XLSX or CSV.');
    let raw=new TextDecoder().decode(bytes);
    if(raw.includes('\ufffd'))raw=new TextDecoder('gb18030').decode(bytes);
    const header=raw.split(/\r?\n/).slice(0,5).join('\n');
    if(/\.txt$/i.test(file.name))all.push(raw);
    else all.push(sheetColumns(delimitedRows(raw,header.includes('\t')?'\t':header.includes(';')?';':',')));
  }
  const text=all.join('\n').trim();
  if(!text||text.length>45000)throw Error('Choose a sheet with timetable cells only, up to 45,000 characters.');
  return text;
}
