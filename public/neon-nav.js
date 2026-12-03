document.getElementById('neon-more')?.addEventListener('click',()=>document.getElementById('open-menu')?.click());

const collapse=document.getElementById('neon-collapse');collapse?.addEventListener('click',()=>{const closed=document.body.classList.toggle('neon-collapsed');collapse.setAttribute('aria-expanded',String(!closed));collapse.setAttribute('aria-label',closed?'Expandir menu':'Recolher menu');});

const sidebar=document.getElementById('sidebar'),more=document.getElementById('neon-more');if(sidebar&&more)new MutationObserver(()=>more.setAttribute('aria-expanded',String(sidebar.classList.contains('open')))).observe(sidebar,{attributes:true,attributeFilter:['class']});

const menuSearch=document.getElementById("menu-search"),empty=document.getElementById("menu-empty");
const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function filterMenu(){
 const q=normalize(menuSearch?.value||"");let matches=0;
 for(const group of document.querySelectorAll("#navigation .menu-group")){
 let found=0;const label=normalize(group.getAttribute("aria-label")||"");
 for(const b of group.querySelectorAll("button[data-page]")){
 const show=!q||q.split(/\s+/).every(word=>normalize(b.textContent+" "+b.dataset.page+" "+label).includes(word));b.classList.toggle("menu-filtered",!show);if(show)found++;
 }group.classList.toggle("menu-filtered",found===0);matches+=found;
 }
 if(empty)empty.hidden=matches>0;
}
menuSearch?.addEventListener("input",filterMenu);
document.getElementById("navigation")?.addEventListener("click",e=>{if(e.target.closest("button[data-page]")&&menuSearch){menuSearch.value="";filterMenu();}});
