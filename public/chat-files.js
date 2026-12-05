// Build real downloadable files locally; never execute generated source code.
(function(){
 const enc=new TextEncoder(),formats=["pdf","docx","xlsx","csv","txt","md","js","py","html","css","json"];
 const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
 const name=(title,format)=>(String(title||"arquivo").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,70)||"arquivo")+"."+format;
 function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
 function zip(files){
  const chunks=[],central=[];let offset=0,centralSize=0;
  for(const [path,text] of Object.entries(files)){
   const n=enc.encode(path),data=enc.encode(text),crc=crc32(data);
   const local=new Uint8Array(30+n.length),a=new DataView(local.buffer);a.setUint32(0,0x04034b50,true);a.setUint16(4,20,true);a.setUint16(6,0x800,true);a.setUint16(12,33,true);a.setUint32(14,crc,true);a.setUint32(18,data.length,true);a.setUint32(22,data.length,true);a.setUint16(26,n.length,true);local.set(n,30);
   const entry=new Uint8Array(46+n.length),b=new DataView(entry.buffer);b.setUint32(0,0x02014b50,true);b.setUint16(4,20,true);b.setUint16(6,20,true);b.setUint16(8,0x800,true);b.setUint16(14,33,true);b.setUint32(16,crc,true);b.setUint32(20,data.length,true);b.setUint32(24,data.length,true);b.setUint16(28,n.length,true);b.setUint32(42,offset,true);entry.set(n,46);
   chunks.push(local,data);central.push(entry);offset+=local.length+data.length;centralSize+=entry.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return [...chunks,...central,end];
 }
 const pre='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',rel="http://schemas.openxmlformats.org/package/2006/relationships",office="http://schemas.openxmlformats.org/officeDocument/2006/relationships",types="http://schemas.openxmlformats.org/package/2006/content-types",w="http://schemas.openxmlformats.org/wordprocessingml/2006/main",ss="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
 const rels=(target)=>pre+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="'+target+'"/></Relationships>';
 const contentTypes=overrides=>pre+'<Types xmlns="'+types+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+overrides.map(([path,type])=>'<Override PartName="/'+path+'" ContentType="'+type+'"/>').join("")+'</Types>';
 function docx(f){
  const para=(line,bold=false)=>'<w:p><w:r>'+(bold?'<w:rPr><w:b/><w:sz w:val="32"/></w:rPr>':'')+'<w:t xml:space="preserve">'+xml(line)+'</w:t></w:r></w:p>';
  return zip({"[Content_Types].xml":contentTypes([["word/document.xml","application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"]]),"_rels/.rels":rels("word/document.xml"),"word/document.xml":pre+'<w:document xmlns:w="'+w+'"><w:body>'+para(f.title,true)+f.text.split(/\r?\n/).map(line=>para(line)).join("")+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>'});
 }
 function xlsx(f){
  const rows=f.rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((c,j)=>{const cell=String.fromCharCode(65+j)+(i+1);return typeof c==="number"?'<c r="'+cell+'"><v>'+c+'</v></c>':'<c r="'+cell+'" t="inlineStr"><is><t xml:space="preserve">'+xml(c)+'</t></is></c>';}).join("")+'</row>').join("");
  return zip({"[Content_Types].xml":contentTypes([["xl/workbook.xml","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"],["xl/worksheets/sheet1.xml","application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"]]),"_rels/.rels":rels("xl/workbook.xml"),"xl/workbook.xml":pre+'<workbook xmlns="'+ss+'" xmlns:r="'+office+'"><sheets><sheet name="Dados" sheetId="1" r:id="rId1"/></sheets></workbook>',"xl/_rels/workbook.xml.rels":pre+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',"xl/worksheets/sheet1.xml":pre+'<worksheet xmlns="'+ss+'"><sheetData>'+rows+'</sheetData></worksheet>'});
 }
 function csv(f){return "\ufeff"+f.rows.map(r=>r.map(c=>{let v=String(c);if(typeof c==="string"&&/^[\s\x00-\x1f]*[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}).join(";")).join("\r\n");}
 // Core PDF font supports WinAnsi Latin characters. Non-Latin glyphs use a visible '?'.
 function pdf(f){
  const hex=s=>Array.from(s,c=>{const n=c.codePointAt(0);const extra={"€":128,"–":150,"—":151,"‘":145,"’":146,"“":147,"”":148,"…":133,"•":149};return (extra[c]??(n>=32&&n<=255?n:63)).toString(16).padStart(2,"0");}).join("");
  const lines=[];for(const line of f.text.replace(/\t/g,"    ").split(/\r?\n/)){if(!line){lines.push("");continue;}let rest=line;while(rest.length>84){let at=rest.lastIndexOf(" ",84);if(at<20)at=84;lines.push(rest.slice(0,at));rest=rest.slice(at).replace(/^ /,"");}lines.push(rest);}
  const pages=[];for(let i=0;i<Math.max(1,lines.length);i+=47)pages.push(lines.slice(i,i+47));const objects=["","<< /Type /Catalog /Pages 2 0 R >>","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
  const ids=[];for(let i=0;i<pages.length;i++){const page=objects.length,stream=page+1;ids.push(page+" 0 R");objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "+stream+" 0 R >>");
   const commands="BT /F1 15 Tf 45 795 Td <"+hex(f.title.slice(0,80))+"> Tj ET\nBT /F1 10 Tf 14 TL 45 763 Td "+pages[i].map((line,j)=>(j?"T* ":"")+"<"+hex(line)+"> Tj").join("\n")+" ET\nBT /F1 9 Tf 45 32 Td <"+hex("Página "+(i+1)+" / "+pages.length)+"> Tj ET";
   objects.push("<< /Length "+commands.length+" >>\nstream\n"+commands+"\nendstream");}
  objects[2]="<< /Type /Pages /Count "+ids.length+" /Kids ["+ids.join(" ")+"] >>";
  let out="%PDF-1.4\n",offsets=[0];for(let i=1;i<objects.length;i++){offsets.push(out.length);out+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}const xref=out.length;out+="xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";return out;
 }
 function build(f){
  if(!f||!formats.includes(f.format)||typeof f.title!=="string")throw Error("Arquivo inválido.");
  const mime={pdf:"application/pdf",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",csv:"text/csv;charset=utf-8"};
  const rows=["csv","xlsx"].includes(f.format);
  if(rows?(!Array.isArray(f.rows)||!f.rows.length||f.rows.length>100||f.rows.some(r=>!Array.isArray(r)||r.length>20||r.some(c=>typeof c!=="string"&&!(typeof c==="number"&&Number.isFinite(c))||String(c).length>500))):typeof f.text!=="string"||f.text.length>16000)throw Error("Conteúdo inválido.");
  const parts=f.format==="docx"?docx(f):f.format==="xlsx"?xlsx(f):[f.format==="pdf"?pdf(f):f.format==="csv"?csv(f):f.text];
  return {name:name(f.title,f.format),blob:new Blob(parts,{type:mime[f.format]||"application/octet-stream"})};
 }
 globalThis.ZynoxChatFiles=Object.freeze({formats,build});
})();
