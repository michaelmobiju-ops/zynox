import {refreshVariant} from "./product-announcement.js";
import {csvCell} from "./crm.js";
import {encryptLicenseStock,validProductKey} from "./product-licenses.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const headers={products:["nome","descricao","variacao","preco_centavos"],stock:["key"]};
export function parseMigrationCsv(text,kind){
 if(typeof text!=="string"||text.length>100000||!Object.hasOwn(headers,kind))throw Error("Arquivo inválido ou maior que 100 KB.");
 const source=text.replace(/^\uFEFF/,""),first=source.split(/\r?\n/,1)[0],delimiter=first.includes(";")?";":",";
 let rows=[],row=[],value="",quoted=false,closed=false;
 const push=()=>{row.push(value);value="";closed=false;};
 const finish=()=>{push();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>51)throw Error("Máximo de 50 linhas de dados.");};
 for(let i=0;i<source.length;i++){
  const c=source[i];if(quoted){if(c==='"'){if(source[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;continue;}
  if(c===delimiter){push();continue;}
  if(c==="\n"||c==="\r"){if(c==="\r"&&source[i+1]==="\n")i++;finish();continue;}
  if(c==='"'&&!value&&!closed){quoted=true;continue;}
  if(closed||c==='"')throw Error("Aspas inválidas no CSV.");
  value+=c;
 }
 if(quoted)throw Error("Aspas não fechadas no CSV.");if(value||row.length||closed)finish();
 if(!rows.length||rows[0].length!==headers[kind].length||rows[0].some((v,i)=>v.trim().toLowerCase()!==headers[kind][i]))throw Error("Cabeçalho inválido. Baixe o modelo.");
 if(rows.length<2)throw Error("Arquivo sem dados.");
 if(rows.slice(1).some(r=>r.length!==headers[kind].length))throw Error("Quantidade de colunas inválida.");
 return rows.slice(1);
}
export function productGroups(rows){
 const groups=new Map(),errors=[];
 for(const [i,row] of rows.entries()){
  const [name,desc,variant,price]=row.map(v=>v.trim()),line=i+2;
  if(!name||name.length>256||desc.length>4096||!variant||variant.length>80||!/^\d{1,9}$/.test(price)||Number(price)<1||Number(price)>100000000){errors.push({line,error:"Nome, descrição, variação ou preço em centavos inválido."});continue;}
  const k=name.toLowerCase();if(!groups.has(k))groups.set(k,{name,description:desc,variants:[],line});
  const g=groups.get(k);
  if(g.description!==desc||g.variants.some(v=>v.name.toLowerCase()===variant.toLowerCase())||g.variants.length>=25){errors.push({line,error:"Descrição divergente, variação duplicada ou mais de 25 variações."});continue;}
  g.variants.push({name:variant,price_cents:Number(price)});
 }
 if(groups.size>25)errors.push({line:0,error:"Máximo de 25 produtos por arquivo."});
 return {groups:[...groups.values()],errors};
}
export async function migrationApi(request,env,store,body,storeChannels){
 const db=env.DB,id=store.id,url=new URL(request.url);
 if(request.method==="GET"){
  if(url.searchParams.get("export")==="products"){
   const rows=(await db.prepare("SELECT p.name,p.description,v.name variant,v.price_cents FROM products p JOIN variants v ON v.product_id=p.id WHERE p.store_id=? AND p.status<>'archived' ORDER BY p.name,p.id,v.id LIMIT 5001").bind(id).all()).results;
   if(rows.length>5000)return fail("Catálogo maior que 5.000 linhas.",422);
   return new Response("\uFEFF"+[headers.products,...rows.map(r=>[r.name,r.description,r.variant,r.price_cents])].map(r=>r.map(csvCell).join(";")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=zynox-catalogo.csv","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }
  const variants=(await db.prepare("SELECT v.id,v.name,p.name product FROM variants v JOIN products p ON p.id=v.product_id WHERE p.store_id=? AND p.status IN('draft','active') AND v.infinite_stock=0 ORDER BY p.name,v.name LIMIT 500").bind(id).all()).results;return json({variants,stock_configured:typeof env.STOCK_ENCRYPTION_KEY==="string"&&env.STOCK_ENCRYPTION_KEY.length>=32});
 }
 if(request.method!=="POST"||!body||!["preview","import"].includes(body.action))return fail("Ação inválida.");
 if(body.action==="import"&&body.confirm!=="IMPORTAR")return fail("Confirme a importação.");
 let rows;try{rows=parseMigrationCsv(body.csv,body.kind);}catch(e){return fail(e.message);}
 const errors=[],statements=[],preview=[];
 if(body.kind==="products"){
  const channel=body.channel_id;
  if(typeof channel!=="string"||!/^\d{17,20}$/.test(channel))return fail("Selecione o canal dos produtos.");
  const check=await storeChannels(new Request(url.origin+"/api/store/channels?store="+encodeURIComponent(id),{headers:{Cookie:request.headers.get("Cookie")||""}}),env);
  if(!check.ok||!(await check.json()).channels?.some(c=>c.id===channel&&c.available))return fail("Canal não autorizado.",403);
  const g=productGroups(rows);errors.push(...g.errors);
  for(const p of g.groups){
   if(await db.prepare("SELECT id FROM products WHERE store_id=? AND lower(name)=lower(?) AND status<>'archived'").bind(id,p.name).first()){errors.push({line:p.line,error:"Produto com este nome já existe."});continue;}
   preview.push({name:p.name,variants:p.variants.length});
   if(body.action==="import"){
    const pid=crypto.randomUUID();
    // The conditional insert prevents concurrent duplicate-name imports; variants depend on successful insertion.
    statements.push(db.prepare("INSERT INTO products(id,store_id,name,description,channel_id,has_variations,status) SELECT ?,?,?,?,?,?,'draft' WHERE NOT EXISTS(SELECT 1 FROM products WHERE store_id=? AND lower(name)=lower(?) AND status<>'archived')").bind(pid,id,p.name,p.description,channel,p.variants.length>1?1:0,id,p.name));
    for(const v of p.variants)statements.push(db.prepare("INSERT INTO variants(id,product_id,name,price_cents,infinite_stock) SELECT ?,?,?,?,0 WHERE EXISTS(SELECT 1 FROM products WHERE id=? AND store_id=?)").bind(crypto.randomUUID(),pid,v.name,v.price_cents,pid,id));
   }
  }
 }else{
  if(typeof env.STOCK_ENCRYPTION_KEY!=="string"||env.STOCK_ENCRYPTION_KEY.length<32)return fail("Configure STOCK_ENCRYPTION_KEY.",503);
  const v=await db.prepare("SELECT v.id,v.name FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND p.status IN('draft','active') AND v.infinite_stock=0").bind(String(body.variant_id||""),id).first();if(!v)return fail("Variação indisponível.",404);
  const seen=new Set();
  for(const [i,row] of rows.entries()){
   const value=row[0].trim(),line=i+2;
   if(!value||value.length>1000||/[\r\n\0]/.test(value)||validProductKey(value.toUpperCase())){errors.push({line,error:"Key inválida ou licença ZYNOX: use o módulo License para licenças gerenciadas."});continue;}
   if(seen.has(value)){errors.push({line,error:"Key duplicada no arquivo."});continue;}seen.add(value);
   const encrypted=await encryptLicenseStock(value,v.id,env.STOCK_ENCRYPTION_KEY);
   if(await db.prepare("SELECT 1 FROM stock WHERE variant_id=? AND key_fingerprint=?").bind(v.id,encrypted.fingerprint).first()){errors.push({line,error:"Key já registrada nesta variação, inclusive se vendida."});continue;}
   preview.push({line,status:"Válida"});
   if(body.action==="import")statements.push(db.prepare("INSERT INTO stock(id,variant_id,key_encrypted,key_fingerprint) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.store_id=? AND p.status IN('draft','active') AND v.infinite_stock=0) ON CONFLICT(variant_id,key_fingerprint) DO NOTHING").bind(crypto.randomUUID(),v.id,encrypted.encrypted,encrypted.fingerprint,v.id,id));
  }
 }
 if(body.action==="preview"||errors.length)return json({valid:!errors.length,preview,errors,imported:false});
 if(!statements.length)return fail("Nenhum item para importar.");
 let results;try{results=await db.batch(statements);}catch(e){if(String(e).includes("plan_product_quota"))return fail("Limite de produtos do plano atingido. Importação cancelada.",409);throw e;}
 const changed=results.reduce((n,r)=>n+(r.meta?.changes||0),0);
 const announcement=body.kind==="stock"?await refreshVariant(env,String(body.variant_id||""),id):"not_published";
 return json({valid:true,imported:true,changed,expected:statements.length,partial:changed!==statements.length,announcement});
}
