export const fileFormats=["pdf","docx","xlsx","csv","txt","md","js","py","html","css","json"];
export function parseFileOutput(raw,format){
 if(!fileFormats.includes(format)||typeof raw!=="string"||raw.length>24000)return null;
 let v;try{v=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));}catch{return null;}
 if(!v||typeof v.title!=="string"||!v.title.trim()||v.title.length>120)return null;
 const title=v.title.replace(/[\x00-\x1f\x7f]/g," ").trim();if(!title)return null;
 if(format==="xlsx"||format==="csv"){
  if(!Array.isArray(v.rows)||!v.rows.length||v.rows.length>100||v.rows.some(r=>!Array.isArray(r)||!r.length||r.length>20||r.some(c=>typeof c!=="string"&&!(typeof c==="number"&&Number.isFinite(c))||String(c).length>500)))return null;
  if(v.rows.flat().reduce((n,c)=>n+String(c).length,0)>16000)return null;
  return {format,title,rows:v.rows};
 }
 if(typeof v.text!=="string"||!v.text.trim()||v.text.length>16000)return null;
 return {format,title,text:v.text};
}
export function fileInstruction(format){
 return "Crie o conteúdo solicitado em português ou no idioma pedido. Retorne APENAS um objeto JSON válido, sem cercas Markdown. Formato solicitado: "+format+". "+(["xlsx","csv"].includes(format)?"Use {\"title\":\"nome curto\",\"rows\":[[\"coluna 1\",\"coluna 2\"],[\"valor\",123]]}; até 100 linhas e 20 colunas, células de texto ou números, sem fórmulas.":"Use {\"title\":\"nome curto\",\"text\":\"conteúdo completo\"}; texto simples ou código conforme pedido; não inclua comentários sobre a criação do arquivo.")+" Não invente dados pessoais nem resultados de execução. Respeite as regras de segurança.";
}
