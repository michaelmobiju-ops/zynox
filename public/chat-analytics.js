(function(){
 const money=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format((Number(n)||0)/100);
 const pct=n=>typeof n==="number"&&Number.isFinite(n)?(n>0?"+":"")+n.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"Sem base anterior";
 function model(a){
  if(!a?.sales||!a.previous||!a.change||!a.stock||!Array.isArray(a.series)||a.series.length!==30)return null;
  const peak=Math.max(1,...a.series.map(x=>Math.max(0,Number(x.revenue_cents)||0)));
  return {peak,series:a.series,metrics:[["Receita bruta",money(a.sales.revenue_cents),pct(a.change.revenue_pct)],["Pedidos confirmados",String(a.sales.orders),pct(a.change.orders_pct)],["Ticket médio",money(a.sales.average_cents),""],["Unidades vendidas",String(a.sales.units),""]],stock:[["Sem estoque",String(a.stock.empty)],["Estoque baixo (1–5)",String(a.stock.low)],["Variações ativas",String(a.stock.variants)]],best:(a.bestSellers||[]).slice(0,10),alerts:(a.alerts||[]).slice(0,10)};
 }
 function render(target,data){
  const m=model(data);if(!m)return;
  const doc=target.ownerDocument,el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const card=el("section",undefined,"studio-analytics-card");card.append(el("h3","ZYNOX AI Analytics"),el("small","Indicadores calculados pelo sistema · 30 dias UTC (hoje parcial)"));
  function tiles(rows){const grid=el("div",undefined,"studio-analytics-grid");for(const [label,value,delta] of rows){const tile=el("div",undefined,"studio-analytics-tile");tile.append(el("small",label),el("strong",value));if(delta)tile.append(el("small",delta+" vs. período anterior"));grid.append(tile);}return grid;}
  card.append(tiles(m.metrics),el("h4","Receita bruta por dia"));
  const graph=el("div",undefined,"studio-analytics-bars");graph.setAttribute("aria-label","Receita bruta diária");graph.setAttribute("role","img");
  for(const x of m.series){const bar=el("span",undefined,"studio-analytics-bar");bar.style.height=(Math.max(0,Number(x.revenue_cents)||0)/m.peak*100)+"%";bar.title=x.day+" · "+money(x.revenue_cents)+" · "+x.orders+" pedidos";graph.append(bar);}
  const axis=el("div",undefined,"studio-analytics-axis");axis.append(el("small",m.series[0].day),el("small",m.series.at(-1).day));card.append(graph,axis);
  const details=el("details");details.append(el("summary","Ver valores diários"));const daily=el("div",undefined,"studio-analytics-list");for(const x of m.series)daily.append(el("p",x.day+" · "+money(x.revenue_cents)+" · "+x.orders+" pedidos"));details.append(daily);
  card.append(details,el("h4","Estoque atual"),tiles(m.stock));
  if(m.alerts.length){const list=el("ul");for(const x of m.alerts)list.append(el("li",x.product+" · "+x.variant+" — "+x.available+" disponíveis"));card.append(el("h4","Prioridades de reposição (até 10)"),list);}
  if(m.best.length){const list=el("ol");for(const x of m.best)list.append(el("li",x.product+" — "+x.units+" unidades · "+money(x.revenue_cents)));card.append(el("h4","Mais vendidos"),list);}
  card.append(el("small","Receita confirmada pode incluir testes; não equivale a lucro ou saldo. Alertas não são previsões. O texto da IA contém sugestões."));target.append(card);
 }
 globalThis.ZynoxChatAnalytics=Object.freeze({model,render});
})();
