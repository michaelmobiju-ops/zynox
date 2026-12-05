// Read PDFs locally; never upload original binary or execute document scripts.
(function(){
 const maxPages=12,maxChars=16000,maxFile=10*1024*1024;
 async function extract(file,load=()=>import("/vendor/pdfjs/pdf.mjs")){
  if(!file||!file.size||file.size>maxFile)throw Error("Selecione um PDF de até 10 MB.");
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!new TextDecoder().decode(bytes.slice(0,1024)).includes("%PDF-"))throw Error("Arquivo PDF inválido.");
  const lib=await load();lib.GlobalWorkerOptions.workerSrc="/vendor/pdfjs/pdf.worker.mjs";
  const task=lib.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,useWasm:false,cMapUrl:"/vendor/pdfjs/cmaps/",cMapPacked:true,standardFontDataUrl:"/vendor/pdfjs/standard_fonts/"});
  let timer;
  try{
   return await Promise.race([ (async()=>{
    const doc=await task.promise;
    const pages=[];let total=0,truncated=doc.numPages>maxPages,scanned=0;
    for(let n=1;n<=Math.min(doc.numPages,maxPages);n++){
     const page=await doc.getPage(n);
     try{
      const content=await page.getTextContent();
      const text=content.items.map(x=>typeof x.str==="string"?x.str+(x.hasEOL?"\n":" "):"").join("").trim();
      if(!text)scanned++;
      const remaining=maxChars-total;
      if(text.length>remaining)truncated=true;
      const part=text.slice(0,remaining);
      pages.push({page:n,text:part});total+=part.length;
      if(total>=maxChars){if(n<doc.numPages)truncated=true;break;}
     }finally{page.cleanup?.();}
    }
    if(!total)throw Error("Não encontrei texto selecionável. PDFs digitalizados precisam de OCR.");
    return {name:String(file.name||"Documento.pdf").replace(/[\r\n]/g," ").slice(0,150),totalPages:doc.numPages,pages,truncated,scanned};
   })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("O PDF demorou demais para ser lido.")),25000);})]);
  }finally{clearTimeout(timer);await task.destroy().catch(()=>{});}
 }
 globalThis.ZynoxChatPDF=Object.freeze({extract});
})();
