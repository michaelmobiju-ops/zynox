import {csvCell} from "./crm.js";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const DAY=86400000;
const iso=d=>new Date(d).toISOString().slice(0,10);
const validDay=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&iso(Date.parse(s))===s;
export function analyticsRange(params,now=Date.now()){
 const today=iso(now),from=params.get("from")||iso(Date.parse(today)-29*DAY),to=params.get("to")||today;
 if(!validDay(from)||!validDay(to)||from>to||to>today)return null;
 const days=(Date.parse(to)-Date.parse(from))/DAY+1;if(days>366)return null;
 const end=iso(Date.parse(to)+DAY),previousFrom=iso(Date.parse(from)-days*DAY);
 return {from,to,end,days,previousFrom,previousTo:iso(Date.parse(from)-DAY)};
}
const paid="o.status IN('paid','delivering','delivered') AND (EXISTS(SELECT 1 FROM payments pay WHERE pay.order_id=o.id AND pay.status='paid' AND pay.amount_cents=o.total_cents) OR EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.store_id=o.store_id AND m.status='confirmed' AND m.amount_cents=o.total_cents))";
const range="o.store_id=? AND "+paid+" AND datetime(o.paid_at)>=datetime(?) AND datetime(o.paid_at)<datetime(?)";
const totals="SELECT count(*) orders,coalesce(sum(o.total_cents),0) revenue_cents,coalesce(sum(o.quantity),0) units,count(DISTINCT o.customer_id) customers FROM orders o WHERE "+range;
const orders="SELECT o.id,o.paid_at,p.name product,v.name variant,o.quantity,o.total_cents,o.status FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id AND p.store_id=o.store_id WHERE "+range+" ORDER BY o.paid_at DESC,o.id LIMIT 5001";
export async function analyticsApi(request,env,store){
 if(request.method!=="GET")return json({error:"Método inválido."},405);
 const url=new URL(request.url),r=analyticsRange(url.searchParams);if(!r)return json({error:"Período inválido. Escolha até 366 dias, sem datas futuras."},400);
 const db=env.DB,args=[store.id,r.from,r.end],query=(sql,...params)=>db.prepare(sql).bind(...params);
 if(url.pathname.endsWith("/export")){
  const rows=(await query(orders,...args).all()).results;
  if(rows.length>5000)return json({error:"Mais de 5.000 vendas. Reduza o período."},422);
  const lines=[["Pedido","Pagamento UTC","Produto","Variação","Unidades","Receita bruta (centavos)","Status"],...rows.map(o=>[o.id,o.paid_at,o.product,o.variant,o.quantity,o.total_cents,o.status])];
  return new Response("\uFEFF"+lines.map(row=>row.map(csvCell).join(";")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=zynox-analytics.csv","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 const result=await db.batch([
  query(totals,...args),query(totals,store.id,r.previousFrom,r.from),
  query("SELECT date(o.paid_at) day,count(*) orders,sum(o.total_cents) revenue_cents FROM orders o WHERE "+range+" GROUP BY date(o.paid_at) ORDER BY day",...args),
  query("SELECT p.id,p.name,sum(o.quantity) units,count(*) orders,sum(o.total_cents) revenue_cents FROM orders o JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id AND p.store_id=o.store_id WHERE "+range+" GROUP BY p.id,p.name ORDER BY units DESC,revenue_cents DESC,p.id LIMIT 10",...args),
  query("SELECT c.id,c.username,count(*) orders,sum(o.total_cents) revenue_cents FROM orders o JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id WHERE "+range+" GROUP BY c.id,c.username ORDER BY revenue_cents DESC,c.id LIMIT 10",...args),
  query("SELECT count(*) total,coalesce(sum(CASE WHEN "+paid+" THEN 1 ELSE 0 END),0) confirmed FROM orders o WHERE o.store_id=? AND datetime(o.created_at)>=datetime(?) AND datetime(o.created_at)<datetime(?)",...args)
 ]);
 const [current,previous,daily,products,customers,cohort]=result.map(x=>x.results);
 const stats=x=>({...x,average_cents:x.orders?Math.round(x.revenue_cents/x.orders):0});
 const byDay=new Map(daily.map(x=>[x.day,x]));const series=Array.from({length:r.days},(_,i)=>{const day=iso(Date.parse(r.from)+i*DAY);return byDay.get(day)||{day,orders:0,revenue_cents:0};});
 return json({range:r,current:stats(current[0]),previous:stats(previous[0]),series,products,customers,checkout:{...cohort[0],rate:cohort[0].total?cohort[0].confirmed/cohort[0].total:null}});
}
