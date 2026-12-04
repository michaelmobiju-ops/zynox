// Small, deliberately restricted Markdown renderer. No raw HTML, external images,
// or executable links. The model's output is always rendered as text nodes.
(function(){
 const heading=/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
 const fence=/^ {0,3}(`{3,}|~{3,})\s*([\w.+#-]{0,30})\s*$/;
 const list=/^ {0,3}([-+*]|\d{1,6}[.)])\s+(.+)$/;
 const rule=/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
 const quote=/^ {0,3}>\s?(.*)$/;
 const cells=s=>s.trim().replace(/^\|/,"").replace(/\|$/,"").split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,"|"));
 const separator=s=>s.includes("|")&&cells(s).length>0&&cells(s).every(x=>/^:?-{3,}:?$/.test(x));
 function inline(s,depth=0){
  if(depth>=5)return [{type:"text",text:s}];
  const out=[];let plain="";
  const flush=()=>{if(plain){out.push({type:"text",text:plain});plain="";}};
  for(let i=0;i<s.length;){
   const tail=s.slice(i);let m;
   if((m=/^\\([\\`*_~[\]|])/.exec(tail))){plain+=m[1];i+=m[0].length;continue;}
   if((m=/^(`+)([^\n]+?)\1(?!`)/.exec(tail))){flush();out.push({type:"code",text:m[2]});i+=m[0].length;continue;}
   if((m=/^(\*\*|__|~~|\*|_)(?=\S)(.+?)(?<=\S)\1/.exec(tail))&&!(m[1]==="_"&&i>0&&/\w/.test(s[i-1]))){flush();out.push({type:m[1]==="~~"?"del":m[1].length===2?"strong":"em",children:inline(m[2],depth+1)});i+=m[0].length;continue;}
   // Render Markdown link labels; allow HTTPS and HTTP only, never fetch images.
   if((m=/^(!?)\[([^\]\n]{1,300})\]\(([^)\s]{1,1000})\)/.exec(tail))){flush();let url=null;try{const u=new URL(m[3]);if(!m[1]&&["https:","http:"].includes(u.protocol)&&!u.username&&!u.password)url=u.href;}catch{}out.push(url?{type:"link",url,children:inline(m[2],depth+1)}:{type:"text",text:m[2]});i+=m[0].length;continue;}
   plain+=s[i++];
  }
  flush();return out;
 }
 function parse(value){
  const lines=String(value??"").slice(0,8000).replace(/\r\n?/g,"\n").split("\n"),out=[];
  const special=(s,i)=>!s.trim()||heading.test(s)||fence.test(s)||list.test(s)||rule.test(s)||quote.test(s)||(s.includes("|")&&separator(lines[i+1]||""));
  for(let i=0;i<lines.length;){
   const line=lines[i];if(!line.trim()){i++;continue;}
   let m;
   if((m=fence.exec(line))){
    const body=[],mark=m[1][0],len=m[1].length;i++;
    while(i<lines.length){const t=lines[i],close=t.trim();if(close.length>=len&&[...close].every(c=>c===mark)){i++;break;}body.push(t);i++;}
    out.push({type:"codeblock",language:m[2],text:body.join("\n")});continue;
   }
   if((m=heading.exec(line))){out.push({type:"heading",level:m[1].length,children:inline(m[2])});i++;continue;}
   if(rule.test(line)){out.push({type:"rule"});i++;continue;}
   if(line.includes("|")&&separator(lines[i+1]||"")){
    const headers=cells(line),spec=cells(lines[i+1]);
    if(headers.length===spec.length&&headers.length<=20){
     const align=spec.map(x=>x.startsWith(":")&&x.endsWith(":")?"center":x.endsWith(":")?"right":"left"),rows=[];i+=2;
     while(i<lines.length&&lines[i].includes("|")&&lines[i].trim()&&rows.length<100&&!fence.test(lines[i])){
      const row=cells(lines[i]);rows.push(headers.map((_,j)=>inline(row[j]||"")));i++;
     }
     out.push({type:"table",headers:headers.map(x=>inline(x)),align,rows});continue;
    }
   }
   if((m=list.exec(line))){
    const ordered=/^\d/.test(m[1]),items=[],start=ordered?parseInt(m[1],10):1;
    while(i<lines.length&&(m=list.exec(lines[i]))&&/^\d/.test(m[1])===ordered){items.push(inline(m[2]));i++;}
    out.push({type:"list",ordered,start,items});continue;
   }
   if(quote.test(line)){
    const body=[];while(i<lines.length&&(m=quote.exec(lines[i]))){body.push(m[1]);i++;}
    out.push({type:"quote",children:inline(body.join("\n"))});continue;
   }
   const body=[line];i++;while(i<lines.length&&!special(lines[i],i))body.push(lines[i++]);
   out.push({type:"paragraph",children:inline(body.join("\n"))});
  }
  return out;
 }
 function render(target,value){
  const doc=target.ownerDocument,fragment=doc.createDocumentFragment();
  const el=tag=>doc.createElement(tag);
  function fill(parent,tokens){for(const t of tokens){if(t.type==="text"){parent.append(doc.createTextNode(t.text));continue;}const child=el(t.type==="link"?"a":t.type);if(t.type==="link"){child.href=t.url;child.target="_blank";child.rel="noopener noreferrer";}if(t.text!==undefined)child.textContent=t.text;else fill(child,t.children);parent.append(child);}}
  for(const b of parse(value)){
   let block;
   if(b.type==="codeblock"){block=el("div");block.className="studio-codeblock";const bar=el("div");bar.className="studio-codebar";const label=el("span");label.textContent=b.language||"Código";const copy=el("button");copy.type="button";copy.textContent="Copiar código";copy.addEventListener("click",async()=>{try{await globalThis.navigator.clipboard.writeText(b.text);copy.textContent="Copiado!";}catch{copy.textContent="Não foi possível copiar";}});bar.append(label,copy);const pre=el("pre"),code=el("code");code.textContent=b.text;pre.append(code);block.append(bar,pre);}
   else if(b.type==="list"){block=el(b.ordered?"ol":"ul");if(b.ordered)block.start=b.start;for(const item of b.items){const li=el("li");fill(li,item);block.append(li);}}
   else if(b.type==="table"){block=el("div");block.className="studio-table-scroll";const table=el("table"),head=el("thead"),tr=el("tr");b.headers.forEach((v,i)=>{const th=el("th");th.scope="col";th.style.textAlign=b.align[i];fill(th,v);tr.append(th);});head.append(tr);const body=el("tbody");for(const row of b.rows){const r=el("tr");row.forEach((v,i)=>{const td=el("td");td.style.textAlign=b.align[i];fill(td,v);r.append(td);});body.append(r);}table.append(head,body);block.append(table);}
   else if(b.type==="rule"){block=el("hr");}
   else{block=el(b.type==="heading"?"h"+b.level:b.type==="quote"?"blockquote":"p");fill(block,b.children);}
   fragment.append(block);
  }
  target.replaceChildren(fragment);
 }
 globalThis.ZynoxChatMarkdown=Object.freeze({parse,inline,render});
})();
