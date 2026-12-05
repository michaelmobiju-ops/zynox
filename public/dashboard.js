const ZYNOX = {
  user: null,
  subscription: null,
  currentPage: "home"
};

const pageNames = {
  home: "Início",
  dashboard: "Dashboard",
  bot: "Meu bot",
  servers: "Servidores",
  products: "Produtos",
  sales: "Vendas",
  deliveries: "Central de entregas",
  coupons: "Cupons e ofertas",
  customers: "ZYNOX CRM",
  rewards: "ZYNOX Rewards",
  productlicenses: "ZYNOX License",
  whitelabel: "ZYNOX White Label",
  staff: "ZYNOX Staff",
  tickets: "Tickets",
  payments: "Pagamentos",
  gateways: "Gateways e bancos",
  wallet: "Carteira digital",
  ai: "ZYNOX AI",
  studio: "ZYNOX Studio",
  flow: "ZYNOX Flow",
  marketing: "ZYNOX Marketing",
  marketplace: "ZYNOX Marketplace",
  developerapi: "ZYNOX API",
  backup: "ZYNOX Backup",
  migration: "ZYNOX Migration",
  giveaways: "ZYNOX Giveaways",
  invites: "ZYNOX Invites",
  shield: "ZYNOX Shield",
  reports: "ZYNOX Analytics",
  integrations: "Integrações",
  plans: "Planos",
  notifications: "Notificações",
  settings: "Configurações",
  support: "Suporte",
  account: "Minha conta",
  monitor: "ZYNOX Monitor",
  control: "ZYNOX CONTROL"
};

let homeContent = "";
const money = n => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(n||0)/100);
function toast(message,success=false){
  let host=element("zynox-toasts");if(!host){host=node("div");host.id="zynox-toasts";host.setAttribute("aria-live","polite");document.body.append(host);}
  const item=node("div",String(message||"Erro desconhecido"),"zynox-toast"+(success?" success":""));host.append(item);
  setTimeout(()=>item.remove(),7000);
}
window.alert=message=>toast(message);
function confirmInApp(message){
 return new Promise(resolve=>{
  const shade=node("div",undefined,"zynox-confirm-shade"),dialog=node("div",undefined,"zynox-confirm");
  dialog.append(node("h3","Confirmar ação"),node("p",message));
  const actions=node("div",undefined,"control-navigation");
  const finish=value=>{shade.remove();resolve(value);};
  actions.append(button("Cancelar",()=>finish(false)),button("Confirmar",()=>finish(true),true));
  dialog.append(actions);shade.append(dialog);document.body.append(shade);
 });
}

function element(id) {
  return document.getElementById(id);
}

function isAdmin() {
  return ["owner", "admin"].includes(
    ZYNOX.user?.role
  );
}

function isOwner() {
  return ZYNOX.user?.role === "owner";
}

function node(tag, text, className) {
  const item = document.createElement(tag);

  if (text !== undefined) {
    item.textContent = text;
  }

  if (className) {
    item.className = className;
  }

  return item;
}

function openMenu() {
  element("sidebar")?.classList.add("open");
  element("overlay")?.classList.add("active");

  if (element("overlay")) {
    element("overlay").hidden = false;
  }
}

function closeMenu() {
  element("sidebar")?.classList.remove("open");
  element("overlay")?.classList.remove("active");

  if (element("overlay")) {
    element("overlay").hidden = true;
  }
}

async function api(path, body) {
  const options = {
    credentials: "same-origin",
    cache: "no-store"
  };

  if (body !== undefined) {
    options.method = "POST";
    options.headers = {
      "Content-Type": "application/json"
    };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(path, options);

  if (response.status === 401) {
    window.location.replace("/");
    throw new Error("Sessão encerrada.");
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || "Não foi possível concluir."
    );
  }

  return data;
}

function panel(title, description) {
  const box = node("section", undefined, "control-panel");
  box.dataset.module = ZYNOX.currentPage || "home";

  box.appendChild(node("h2", title));

  if (description) {
    box.appendChild(node("p", description));
  }

  return box;
}

function button(text, action, danger = false) {
  const item = node(
    "button",
    text,
    danger ? "control-danger" : "control-button"
  );

  item.type = "button";

  item.addEventListener("click", async () => {
    if (item.disabled) return;

    item.disabled = true;

    try {
      await action();
    } catch (error) {
      alert(error.message);
    } finally {
      item.disabled = false;
    }
  });

  return item;
}

function input(placeholder, type = "text") {
  const item = node("input");

  item.type = type;
  item.placeholder = placeholder;
  item.className = "control-input";

  return item;
}

function select(options) {
  const root=node("div",undefined,"zynox-select control-input");
  root.tabIndex=0;root.setAttribute("role","combobox");root.setAttribute("aria-expanded","false");
  const display=node("button",undefined,"zynox-select-current");display.type="button";
  const choices=node("div",undefined,"zynox-select-menu");choices.hidden=true;
  const values=[];let selected="",disabled=false;
  const close=()=>{choices.hidden=true;root.setAttribute("aria-expanded","false");};
  const refresh=()=>{const found=values.find(x=>x.value===selected);display.textContent=(found?.label||"Selecione")+" ▾";choices.replaceChildren();for(const o of values){const item=node("button",o.label,"zynox-select-option");item.type="button";item.disabled=o.disabled;item.setAttribute("role","option");item.setAttribute("aria-selected",String(o.value===selected));item.addEventListener("click",()=>{if(disabled)return;selected=o.value;refresh();close();root.dispatchEvent(new Event("change",{bubbles:true}));});choices.append(item);}};
  Object.defineProperty(root,"value",{get:()=>selected,set:v=>{selected=String(v);refresh();}});
  Object.defineProperty(root,"disabled",{get:()=>disabled,set:v=>{disabled=Boolean(v);display.disabled=disabled;close();}});
  Object.defineProperty(root,"options",{get:()=>values});
  root.replaceChildren=(...items)=>{values.length=0;selected="";for(const o of items){if(o instanceof HTMLOptionElement)root.addOption(o.value,o.textContent,o.disabled);}refresh();};
  root.addOption=(value,label,disabledOption=false)=>{values.push({value:String(value),label:String(label),disabled:Boolean(disabledOption)});if(values.length===1)selected=String(value);refresh();};
  root.append=(...nodes)=>{for(const o of nodes){if(o instanceof HTMLOptionElement)root.addOption(o.value,o.textContent,o.disabled);else HTMLElement.prototype.append.call(root,o);}};
  for(const [value,label] of options)root.addOption(value,label);
  display.addEventListener("click",()=>{if(disabled)return;choices.hidden=!choices.hidden;root.setAttribute("aria-expanded",String(!choices.hidden));});
  root.addEventListener("keydown",e=>{if(e.key==="Escape")close();if(e.key==="Enter"&&e.target===root){e.preventDefault();display.click();}});
  document.addEventListener("click",e=>{if(!root.contains(e.target))close();});
  HTMLElement.prototype.append.call(root,display,choices);
  return root;
}

function field(label, item) {
  const wrapper = node("label", undefined, "control-field");

  wrapper.appendChild(node("span", label));
  wrapper.appendChild(item);

  return wrapper;
}

function formatDate(value) {
  if (!value) return "—";

  const normalized = String(value).includes("T")
    ? value
    : String(value).replace(" ", "T") + "Z";

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("pt-BR");
}

function updateProfile() {
  const user = ZYNOX.user;

  if (!user) return;

  const role = user.role === "owner"
    ? "DONO"
    : user.role === "admin"
      ? "ADM"
      : "ASSINANTE";

  if(element("selected-server"))element("selected-server").textContent=ZYNOX.store?.name||"Servidores";
  const sideAvatar=element("sidebar-profile-avatar");if(sideAvatar){sideAvatar.replaceChildren();if(ZYNOX.discordProfile?.avatar_url){const pic=node("img");pic.src=ZYNOX.discordProfile.avatar_url;pic.alt="Foto do Discord";sideAvatar.append(pic);}else sideAvatar.textContent=user.username.slice(0,1).toUpperCase();}
  const sideName=element("sidebar-profile-name");if(sideName)sideName.textContent=ZYNOX.discordProfile?.display_name||user.username;
  const sideRole=element("sidebar-profile-role");if(sideRole)sideRole.textContent=role;
  const headerAvatar=element("header-avatar");if(headerAvatar){headerAvatar.replaceChildren();if(ZYNOX.discordProfile?.avatar_url){const img=node("img");img.src=ZYNOX.discordProfile.avatar_url;img.alt="Foto de perfil";img.loading="lazy";headerAvatar.append(img);}else headerAvatar.textContent=user.username.slice(0,1).toUpperCase();}
  if (element("username")) {
    element("username").textContent = user.username;
  }

  if (element("user-plan")) {
    element("user-plan").textContent = role;
  }

  if (element("welcome-name")) {
    element("welcome-name").textContent = user.username;
  }

  if(element("owner-monitor-nav"))element("owner-monitor-nav").hidden=!isOwner();
  if (element("admin-navigation")) {
    element("admin-navigation").hidden = !isAdmin();
  }
}

function renderAccount(refresh=false){
  if(refresh)element("main-content").replaceChildren();
  const box=panel("Minha conta","Seu perfil e informações da assinatura ZYNOX.");
  const hero=node("div",undefined,"account-hero");
  const profile=ZYNOX.discordProfile||{};
  const banner=node("div",undefined,"account-banner");
  if(profile.banner_url){const img=node("img");img.src=profile.banner_url;img.alt="Banner do Discord";banner.append(img);}
  const row=node("div",undefined,"account-identity");
  const avatar=node("div",ZYNOX.user.username.slice(0,2).toUpperCase(),"account-avatar");
  if(profile.avatar_url){const img=node("img");img.src=profile.avatar_url;img.alt="Foto de perfil do Discord";avatar.append(img);}
  row.append(avatar,node("div",undefined,"account-name"));
  row.lastChild.append(node("h2",profile.display_name||ZYNOX.user.username),node("p","@"+ZYNOX.user.username));
  hero.append(banner,row);
  const details=node("div",undefined,"account-details");
  const sub=ZYNOX.subscription;
  for(const [label,value] of [["Usuário",ZYNOX.user.username],["ID da conta",ZYNOX.user.id],["Cargo",ZYNOX.user.role==="owner"?"Proprietário":ZYNOX.user.role==="admin"?"Administrador":"Assinante"],["Plano",isAdmin()?"Acesso administrativo ilimitado":sub?.plan?.toUpperCase()||"Sem plano"],["Validade",isAdmin()?"Ilimitada":sub?.lifetime?"Vitalícia":formatDate(sub?.expires_at)],["Discord ID",ZYNOX.user.discord_id||"Não vinculado"],["Situação da conta",ZYNOX.user.status||"Ativa"]]){
    const item=node("div",undefined,"account-detail");item.append(node("span",label),node("strong",value));details.append(item);
  }
  box.append(hero,details,button("Atualizar plano",()=>navigate("plans")),button("Gerenciar meus servidores",()=>navigate("servers")));
  element("main-content").append(box);
}

async function renderPlans(){
 const main=element("main-content"),box=panel("Atualizar plano","Escolha o plano e o período.");main.append(box);
 try{const d=await api("/api/plans");if(!box.isConnected)return;const grid=node("div",undefined,"zynox-plan-grid");for(const p of d.plans){const card=node("div",undefined,"zynox-plan-choice");card.append(node("h3",p.name),node("p",p.description));for(const benefit of p.benefits)card.append(node("p","✓ "+benefit));card.append(button("Ver períodos e valores",()=>location.href="/plan-detail.html?plan="+encodeURIComponent(p.plan)));grid.append(card);}box.append(grid,node("p","Pagamentos de assinatura indisponíveis. Ativação por licença."));}catch(e){box.append(node("p",e.message));}
}

// ESTATÍSTICAS ADMINISTRATIVAS

async function controlStats(container) {
  const data = await api("/api/control/stats");

  const grid = node("div", undefined, "control-grid");

  const items = [
    ["Assinantes", data.subscribers],
    ["Assinaturas ativas", data.activeSubscriptions],
    ["Contas suspensas", data.suspended],
    ["Keys disponíveis", data.availableLicenses],
    ["Administradores", data.administrators]
  ];

  items.forEach(([label, value]) => {
    const card = node("div", undefined, "control-stat");

    card.append(
      node("p", label),
      node("h2", String(value))
    );

    grid.appendChild(card);
  });

  container.appendChild(grid);
}

// GERADOR DE LICENÇAS

async function controlLicenses(container) {
  if (!isOwner()) return;

  const box = panel(
    "Gerador de licenças",
    "Crie keys de assinatura exclusivas."
  );

  const plan = select([
    ["starter", "Starter"],
    ["pro", "Pro"],
    ["premium", "Premium"]
  ]);

  const duration = input("Duração", "number");
  duration.value = "30";
  duration.min = "1";

  const unit = select([
    ["minutes", "Minutos"],
    ["hours", "Horas"],
    ["days", "Dias"],
    ["months", "Meses"],
    ["years", "Anos"]
  ]);

  unit.value = "days";

  const quantity = input("Quantidade", "number");
  quantity.value = "1";
  quantity.min = "1";
  quantity.max = "50";

  const lifetime = input("", "checkbox");

  lifetime.addEventListener("change", () => {
    duration.disabled = lifetime.checked;
    unit.disabled = lifetime.checked;
  });

  const output = node("textarea");
  output.className = "control-input";
  output.readOnly = true;
  output.rows = 6;
  output.placeholder = "As keys aparecerão aqui.";

  box.append(
    field("Plano", plan),
    field("Duração", duration),
    field("Unidade", unit),
    field("Quantidade", quantity),
    field("Vitalício", lifetime),

    button("Gerar licenças", async () => {
      const data = await api(
        "/api/owner/licenses/create",
        {
          plan: plan.value,
          duration: Number(duration.value),
          unit: unit.value,
          duration_unit: unit.value,
          quantity: Number(quantity.value),
          lifetime: lifetime.checked
        }
      );

      const keys = data.keys || data.licenses || [];

      output.value = keys.map(item =>
        typeof item === "string" ? item : item.key
      ).filter(Boolean).join("\n");

      if (!output.value) {
        alert("Confira a resposta da API de licenças.");
        return;
      }

      alert("Keys geradas. Copie e guarde agora.");
    }),

    output,

    button("Copiar todas as keys", async () => {
      if (!output.value) {
        throw new Error("Nenhuma key gerada.");
      }

      await navigator.clipboard.writeText(output.value);
      alert("Keys copiadas!");
    })
  );

  container.appendChild(box);

  const history = panel("Histórico de licenças");

  const data = await api("/api/owner/licenses/list");

  const licenses = data.licenses || [];

  if (!licenses.length) {
    history.appendChild(
      node("p", "Nenhuma licença encontrada.")
    );
  }

  licenses.forEach(license => {
    const card = node("div", undefined, "control-item");

    card.append(
      node("h3", String(license.plan).toUpperCase()),
      node("p", "ID: " + license.id),
      node("p", "Status: " + license.status),
      node("p", "Criada em: " + formatDate(
        license.created_at
      )),
      node("p", "Utilizada por: " + (
        license.username ||
        license.redeemed_username ||
        license.redeemed_by ||
        "Ninguém"
      ))
    );

    if (license.status !== "revoked") {
      card.appendChild(
        button("Revogar licença", async () => {
          if (!await confirmInApp("Revogar esta licença?")) return;

          await api(
            "/api/owner/licenses/revoke",
            { id: license.id }
          );

          alert("Licença revogada.");
          await renderControl("licenses");
        }, true)
      );
    }

    history.appendChild(card);
  });

  container.appendChild(history);
}

// GERENCIAMENTO DE ASSINANTES

async function controlUsers(container) {
  const box = panel(
    "Gerenciar assinantes",
    "Controle contas, planos e períodos."
  );

  const data = await api("/api/control/users");
  const users = data.users || [];

  const search = input("Buscar usuário ou ID Discord");
  const list = node("div");

  function draw() {
    list.replaceChildren();

    const query = search.value.toLowerCase();

    const filtered = users.filter(user =>
      [
        user.username,
        user.discord_id,
        user.id
      ].some(value =>
        String(value || "").toLowerCase().includes(query)
      )
    );

    if (!filtered.length) {
      list.appendChild(node("p", "Nenhum assinante encontrado."));
    }

    filtered.forEach(user => {
      const card = node("div", undefined, "control-item");

      const plan = select([
        ["starter", "Starter"],
        ["pro", "Pro"],
        ["premium", "Premium"]
      ]);

      plan.value = user.plan || "starter";

      const days = input("Novo período em dias", "number");
      days.value = "30";
      days.min = "1";
      days.max = "36500";

      const lifetime = input("", "checkbox");

      lifetime.checked = Boolean(user.lifetime);
      days.disabled = lifetime.checked;

      lifetime.addEventListener("change", () => {
        days.disabled = lifetime.checked;
      });

      card.append(
        node("h3", user.username),
        node("p", "Discord: " + (user.discord_id || "—")),
        node("p", "Conta: " + user.status),
        node("p", "Plano atual: " + (user.plan || "Nenhum")),
        node("p", "Assinatura: " + (
          user.subscription_status || "Nenhuma"
        )),
        node("p", "Validade: " + (
          user.lifetime
            ? "Vitalício"
            : formatDate(user.expires_at)
        )),

        field("Novo plano", plan),
        field("Novo período em dias", days),
        field("Vitalício", lifetime),

        button("Atualizar assinatura", async () => {
          if (!await confirmInApp(
            "Substituir o período atual da assinatura?"
          )) return;

          await api(
            "/api/control/subscriptions/update",
            {
              id: user.id,
              plan: plan.value,
              days: Number(days.value),
              lifetime: lifetime.checked
            }
          );

          alert("Assinatura atualizada.");
          await renderControl("users");
        }),

        button(
          user.status === "suspended"
            ? "Reativar conta"
            : "Suspender conta",

          async () => {
            const status = user.status === "suspended"
              ? "active"
              : "suspended";

            if (!await confirmInApp("Alterar status desta conta?")) return;

            await api(
              "/api/control/users/status",
              { id: user.id, status }
            );

            await renderControl("users");
          },

          user.status !== "suspended"
        ),

        button("Cancelar assinatura", async () => {
          if (!await confirmInApp("Cancelar esta assinatura?")) return;

          await api(
            "/api/control/subscriptions/cancel",
            { id: user.id }
          );

          await renderControl("users");
        }, true)
      );

      list.appendChild(card);
    });
  }

  search.addEventListener("input", draw);

  box.append(search, list);
  container.appendChild(box);

  draw();
}

// ADMINISTRADORES

async function controlAdmins(container) {
  if (!isOwner()) return;

  const box = panel(
    "Criar administrador",
    "Acesso exclusivo do proprietário."
  );

  const username = input("Nome de usuário");
  username.autocomplete = "off";
  username.autocapitalize = "none";

  const password = input("Senha segura", "password");
  password.autocomplete = "new-password";
  password.minLength = 12;

  box.append(
    field("Usuário", username),
    field("Senha", password),

    button("Criar administrador", async () => {
      try {
        await api(
          "/api/control/admins/create",
          {
            username: username.value.trim().toLowerCase(),
            password: password.value
          }
        );

        alert("Administrador criado.");
        await renderControl("admins");

      } finally {
        password.value = "";
      }
    })
  );

  container.appendChild(box);

  const list = panel("Administradores cadastrados");

  const data = await api("/api/control/admins");

  (data.admins || []).forEach(admin => {
    const card = node("div", undefined, "control-item");

    card.append(
      node("h3", admin.username),
      node("p", "Status: " + admin.status),
      node("p", "Criado em: " + formatDate(admin.created_at)),

      button(
        admin.status === "suspended"
          ? "Reativar administrador"
          : "Suspender administrador",

        async () => {
          if (!await confirmInApp("Alterar status do administrador?")) return;

          await api(
            "/api/control/admins/status",
            {
              id: admin.id,
              status: admin.status === "suspended"
                ? "active"
                : "suspended"
            }
          );

          await renderControl("admins");
        },

        admin.status !== "suspended"
      )
    );

    card.append(button("Excluir cadastro",async()=>{
      if(!await confirmInApp("Excluir definitivamente o cadastro de "+admin.username+"? As sessões serão encerradas."))return;
      await api("/api/control/admins/delete",{id:admin.id});
      toast("Administrador excluído.",true);
      await renderControl("admins");
    },true));
    list.appendChild(card);
  });

  if (!(data.admins || []).length) {
    list.appendChild(
      node("p", "Nenhum administrador cadastrado.")
    );
  }

  container.appendChild(list);
}

// HISTÓRICO ADMINISTRATIVO

async function controlLogs(container) {
  if (!isOwner()) return;

  const box = panel("Histórico administrativo");

  const data = await api("/api/control/logs");

  (data.logs || []).forEach(log => {
    const card = node("div", undefined, "control-item");

    card.append(
      node("h3", log.action),
      node("p", "Responsável: " + (
        log.username || "Sistema"
      )),
      node("p", formatDate(log.created_at)),
      node("p", log.details || "")
    );

    box.appendChild(card);
  });

  container.appendChild(box);
}

// INTERFACE ZYNOX CONTROL

async function renderControl(tab = "stats") {
  if (!isAdmin()) return;

  if (ZYNOX.currentPage !== "control") return;

  const main = element("main-content");

  main.replaceChildren();

  const header = panel(
    "ZYNOX CONTROL",
    isOwner()
      ? "Painel exclusivo do proprietário."
      : "Painel de administração."
  );

  const navigation = node(
    "div",
    undefined,
    "control-navigation"
  );

  const tabs = [
    ["stats", "Visão geral"],
    ["users", "Assinantes"],
    ["marketplace", "Marketplace"]
  ];

  if (isOwner()) {
    tabs.push(
      ["admins", "Administradores"],
      ["logs", "Histórico"],
      ["studio-limits", "Limites do Studio"],
      ["ai-connection","Conexão IA"],
      ["plans-catalog","ZYNOX Plans"]
    );
  }

  tabs.forEach(([key, label]) => {
    const item = button(label, () => renderControl(key));

    if (tab === key) {
      item.classList.add("selected");
    }

    navigation.appendChild(item);
  });

  header.appendChild(navigation);

  main.appendChild(header);

  const content = node("div", undefined, "control-content");

  const loading = node("p", "Carregando...");

  content.appendChild(loading);
  main.appendChild(content);

  try {
    loading.remove();

    if (tab === "stats") {
      await controlStats(content);
    }

    if (tab === "users") {
      await controlUsers(content);
    }


    if (tab === "admins") {
      await controlAdmins(content);
    }

    if (tab === "marketplace") await controlMarketplace(content);
    if(tab==="ai-connection"&&isOwner())await controlAIConnection(content);
    if (tab === "plans-catalog" && isOwner()) await controlPlanCatalog(content);
    if (tab === "studio-limits" && isOwner()) await controlStudioLimits(content);

    if (tab === "logs") {
      await controlLogs(content);
    }

  } catch (error) {
    content.appendChild(
      node("p", error.message, "control-error")
    );

    content.appendChild(
      button("Tentar novamente", () => renderControl(tab))
    );
  }
}

// NAVEGAÇÃO PRINCIPAL

async function loadHomeDashboard() {
  const main=element("main-content");
  const selector=element("dashboard-store");
  if(selector&&ZYNOX.store){selector.replaceChildren(new Option(ZYNOX.store.name,ZYNOX.store.id));selector.disabled=true;}
  const status=element("dashboard-status");
  if(!selector||!status)return;
  const money=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(n||0)/100);
  let serial=0;
  async function refresh(){
    const current=++serial;
    status.textContent="Atualizando indicadores...";
    try{
      const d=await api("/api/dashboard/summary?store="+encodeURIComponent(selector.value));
      if(current!==serial||!main.contains(selector))return;
      if(!ZYNOX.store&&selector.options.length===1){for(const s of d.stores)selector.append(new Option(s.name,s.id));}
      const m=d.metrics;
      element("total-revenue").textContent=money(m.revenue_cents);
      element("total-sales").textContent=String(m.sales);
      element("total-products").textContent=String(m.products);
      element("total-customers").textContent=String(m.customers);
      status.textContent=d.stores.length?"Indicadores atualizados.":"Vincule uma loja em Servidores para começar.";
      const chart=element("sales-chart");chart.replaceChildren();
      const days=new Map(d.days.map(x=>[x.day,x]));
      const series=Array.from({length:7},(_,i)=>{const date=new Date();date.setUTCDate(date.getUTCDate()-6+i);const day=date.toISOString().slice(0,10);return {day,cents:Number(days.get(day)?.cents||0)};});
      const max=Math.max(100,...series.map(x=>x.cents));
      const svg=(tag,attrs={})=>{const el=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
      const graph=svg("svg",{viewBox:"0 0 360 205",role:"img","aria-label":"Receita bruta dos últimos sete dias",class:"sales-line-chart"});
      const defs=svg("defs"),gradient=svg("linearGradient",{id:"sales-fill",x1:"0",y1:"0",x2:"0",y2:"1"});gradient.append(svg("stop",{offset:"0%","stop-color":"#7135FF","stop-opacity":".45"}),svg("stop",{offset:"100%","stop-color":"#7135FF","stop-opacity":"0"}));defs.append(gradient);graph.append(defs);
      const points=series.map((v,i)=>({x:48+i*50,y:163-137*v.cents/max,...v}));
      for(let i=0;i<=4;i++){const y=163-i*137/4;graph.append(svg("line",{x1:48,y1:y,x2:348,y2:y,stroke:"#332B45","stroke-dasharray":"3 4"}));const t=svg("text",{x:42,y:y+3,"text-anchor":"end",fill:"#A19BAD","font-size":8});t.textContent=new Intl.NumberFormat("pt-BR",{notation:"compact",maximumFractionDigits:1}).format(max*i/400);graph.append(t);}
      const path=points.map((p,i)=>(i?"L":"M")+p.x+" "+p.y).join(" ");
      graph.append(svg("path",{d:path+" L348 163 L48 163 Z",fill:"url(#sales-fill)"}),svg("path",{d:path,fill:"none",stroke:"#C084FC","stroke-width":2.5,"stroke-linejoin":"round","stroke-linecap":"round"}));
      const detail=node("p","Toque em um ponto para consultar o faturamento do dia.","chart-detail");
      for(const p of points){const c=svg("circle",{cx:p.x,cy:p.y,r:4,fill:"#C084FC",stroke:"#15121F","stroke-width":1.5,tabindex:0,role:"button","aria-label":p.day+" — "+money(p.cents)});const t=svg("title");t.textContent=p.day+" — "+money(p.cents);c.append(t);const show=()=>detail.textContent=p.day.slice(8)+"/"+p.day.slice(5,7)+" — "+money(p.cents);c.addEventListener("click",show);c.addEventListener("focus",show);c.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")show();});graph.append(c);const label=svg("text",{x:p.x,y:181,fill:"#A19BAD","font-size":9,"text-anchor":"middle"});label.textContent=p.day.slice(8)+"/"+p.day.slice(5,7);graph.append(label);}
      chart.append(graph,detail);
      const recent=element("recent-activities");if(!recent)return;recent.replaceChildren();
      const labels={pending:"Pendente",paid:"Vendido — entrega pendente",delivering:"Vendido — entrega em andamento",delivered:"Vendido — entregue",cancelled:"Cancelado",expired:"Expirado"};
      for(const o of d.recent){const c=node("div",undefined,"control-item");c.append(node("strong",o.product_name+" · "+money(o.total_cents)),node("p",o.store_name+" · "+(labels[o.status]||o.status)+" · "+formatDate(o.created_at)));recent.append(c);}
      if(!d.recent.length)recent.append(node("p","Nenhum pedido registrado."));
    }catch(e){if(current===serial&&main.contains(selector))status.textContent=e.message;}
  }
  selector.addEventListener("change",refresh);
  element("dashboard-refresh")?.addEventListener("click",refresh);
  await refresh();
}

function navigate(page) {
  if(page==="studio")page="ai";
  if (!pageNames[page]) return;
  if(page==="monitor"&&!isOwner())page="home";
  if (!ZYNOX.store && !["home","dashboard","servers","control","account","plans","licenses","support","notifications","monitor","studio","ai"].includes(page)) page="servers";

  if (page === "stock") page="products";
  if (page === "automations") page="integrations";
  if (page === "control" && !isAdmin()) return;

  ZYNOX.currentPage = page;
  try{sessionStorage.setItem("zynox:last-page",page);}catch{}
  document.body.classList.toggle("server-selection-mode",page==="servers");
  document.body.classList.toggle("zynox-chat-mode",page==="ai");
  closeMenu();

  document.querySelectorAll("[data-page]").forEach(item => {
    const active=item.dataset.page===page;item.classList.toggle("active",active);if(active)item.setAttribute("aria-current","page");else item.removeAttribute("aria-current");
  });

  const main = element("main-content");

  main.replaceChildren();

  if (page === "home" || page === "dashboard") {
    main.innerHTML = homeContent;
    updateProfile();
    loadHomeDashboard();
    return;
  }

  if(page==="monitor"){renderMonitor(main);return;}
  if(page==="reports"){renderAnalytics(main);return;}
  if(page==="marketing"){renderMarketing(main);return;}
  if(page==="marketplace"){renderMarketplace(main);return;}
  if(page==="developerapi"){renderDeveloperApi(main);return;}
  if(page==="backup"){renderBackup(main);return;}
  if(page==="migration"){renderMigration(main);return;}
  if(page==="giveaways"){renderGiveaways(main);return;}
  if(page==="invites"){renderInvites(main);return;}
  if(page==="deliveries"){renderDeliveryCenter(main);return;}
  if(page==="rewards"){renderRewards(main);return;}
  if(page==="customers"){renderCRM(main);return;}
  if(page==="productlicenses"){renderProductLicenses(main);return;}
  if(page==="whitelabel"){renderWhiteLabel(main);return;}
  if(page==="staff"){renderStaff(main);return;}
  if(page==="studio"){renderStudio(main);return;}

  if (page === "control") {
    renderControl();
    return;
  }

  if (page === "products") {
    const box=panel("Produtos","Crie, edite e gerencie o estoque de cada produto em um só lugar.");
    const stores=select([["","Selecione a loja"]]),status=node("p","Carregando lojas..."),listing=node("div"),editor=node("div");
    let data={products:[],variants:[]},generation=0;
    const add=button("+ Adicionar produto",()=>openEditor(null));add.disabled=true;
    const search=input("Buscar produtos","search");search.setAttribute("aria-label","Buscar produtos");
    const toolbar=node("div",undefined,"neon-product-toolbar");toolbar.append(search,add);
    listing.classList.add("neon-product-grid");
    const filter=()=>{const q=search.value.trim().toLocaleLowerCase("pt-BR");for(const card of listing.querySelectorAll("[data-product-name]"))card.hidden=!card.dataset.productName.includes(q);};
    search.addEventListener("input",filter);
    box.append(toolbar,status,editor,listing);main.append(box);
    async function load(){
      const id=stores.value,version=++generation;listing.replaceChildren();editor.replaceChildren();add.disabled=!id;
      if(!id){status.textContent="Selecione a loja.";return;}
      status.textContent="Carregando produtos...";
      const d=await api("/api/commerce/products?store="+encodeURIComponent(id));if(version!==generation)return;
      data=d;status.textContent=d.products.length+" produto(s) cadastrado(s).";
      for(const p of d.products){
        const card=node("div",undefined,"control-item");card.style.borderLeft="4px solid "+p.color;card.dataset.productName=String(p.name).toLocaleLowerCase("pt-BR");
        if(p.image_url){const img=node("img");img.src=p.image_url;img.alt="Imagem do produto";img.loading="lazy";img.referrerPolicy="no-referrer";img.style.cssText="width:100%;max-width:220px;max-height:120px;object-fit:contain;border-radius:8px;";card.append(img);}
        card.append(node("h3",p.name),node("p",p.status==="active"?"Publicado":p.status==="draft"?"Rascunho":p.status));
        for(const v of d.variants.filter(v=>v.product_id===p.id)){const line=node("div",undefined,"neon-variant");line.append(node("strong",v.name+" — "+money(v.price_cents)));const qty=Number(v.available);const state=v.infinite_stock?"available":qty===0?"empty":qty<=3?"low":"available";line.append(node("span","Estoque: "+(v.infinite_stock?"Infinito":v.available),"neon-stock "+state));card.append(line);}
        card.append(button("Editar produto",()=>openEditor(p)),button(p.message_id?"Atualizar anúncio":"Publicar no Discord",async()=>{await api("/api/commerce/publish",{store_id:id,product_id:p.id});toast("Anúncio publicado ou atualizado.",true);await load();}),button("Excluir produto",async()=>{if(!await confirmInApp("Excluir este produto? O anúncio será removido do Discord e o histórico de vendas será preservado."))return;await api("/api/commerce/products/delete",{store_id:id,product_id:p.id});await load();},true));listing.append(card);
      }filter();if(!d.products.length)listing.append(node("p","Nenhum produto cadastrado. Clique em Adicionar produto."));
    }
    async function openEditor(product){
      const id=stores.value;if(!id)return;
      editor.replaceChildren();const form=node("div",undefined,"control-item product-editor");
      editor.append(form);form.append(node("h3",product?"Editar produto":"Adicionar produto"));
      const name=input("Nome do produto"),description=node("textarea",undefined,"control-input"),image=input("https://..."),color=input("","color"),label=input("Comprar"),multiple=input("","checkbox"),channels=select([["","Selecione o canal"]]),rows=node("div"),preview=node("div",undefined,"control-item");
      name.value=product?.name||"";description.value=product?.description||"";image.value=product?.image_url||"";color.value=product?.color||"#7135FF";label.value=product?.button_text||"Comprar";multiple.checked=Boolean(product?.has_variations);channels.disabled=true;
      function renderPreview(){preview.replaceChildren(node("h3",name.value||"Nome do produto"),node("p",description.value||"Descrição"),node("p",label.value||"Comprar"));preview.style.borderLeft="4px solid "+color.value;if(/^https:\/\//i.test(image.value)){const img=node("img");img.src=image.value;img.alt="Prévia da imagem";img.referrerPolicy="no-referrer";img.style.cssText="width:100%;max-height:180px;object-fit:contain";preview.append(img);}}
      for(const e of [name,description,image,color,label])e.addEventListener("input",renderPreview);renderPreview();
      const variants=[];
      function addVariant(v){
        const n=input("Nome da variação"),price=input("Preço em reais","number"),keys=node("textarea",undefined,"control-input"),infinite=input("","checkbox"),row=node("div",undefined,"control-item compact-variant");
        n.value=v?.name|| (variants.length?"":"Padrão");price.min="0.01";price.step="0.01";price.value=v?(v.price_cents/100).toFixed(2):"";keys.placeholder="Uma key por linha";infinite.checked=Boolean(v?.infinite_stock);infinite.disabled=Boolean(v);keys.disabled=Boolean(v?.infinite_stock);
        const entry={id:v?.id,n,price,keys,infinite,row};variants.push(entry);
        const variantNameField=field("Nome da variação",n);row.append(variantNameField,field("Preço",price),node("p","Estoque disponível: "+(v?.infinite_stock?"Infinito":v?.available||0)),field("Adicionar keys",keys),field("Estoque infinito",infinite));
        if(v){
          const stockTools=node("details",undefined,"stock-manager"),stockList=node("div");
          const stockTitle=node("summary","Gerenciar keys cadastradas");stockTools.append(stockTitle,stockList);
          async function refreshKeys(){
            stockList.replaceChildren(node("p","Carregando estoque..."));
            const result=await api("/api/commerce/stock/list?store="+encodeURIComponent(id)+"&variant_id="+encodeURIComponent(v.id));
            stockList.replaceChildren(node("p","Keys cadastradas: "+result.items.length+(result.items.length===150?" (mostrando as 150 mais recentes)":"")));
            for(const item of result.items){
              const line=node("div",undefined,"stock-key-row");
              line.append(node("span","Key "+item.id.slice(0,8)+" • "+(item.status==="available"?"Disponível":item.status==="reserved"?"Reservada":"Utilizada")));
              if(item.status==="available"){const editKey=button("Editar",async()=>{const editRow=node("div",undefined,"stock-key-editor"),newKey=input("Nova key para substituir a atual");newKey.maxLength=1000;newKey.type="password";newKey.autocomplete="off";editRow.append(newKey,button("Salvar nova key",async()=>{if(!newKey.value.trim())throw Error("Informe a nova key.");await api("/api/commerce/stock/replace",{store_id:id,variant_id:v.id,stock_id:item.id,key:newKey.value});newKey.value="";await refreshKeys();toast("Key atualizada.",true);}),button("Cancelar",()=>editRow.remove()));if(line.nextElementSibling?.classList.contains("stock-key-editor"))line.nextElementSibling.remove();line.after(editRow);newKey.focus();});line.append(editKey);}
              if(item.status==="available"&&!result.infinite)line.append(button("Remover",async()=>{
                if(!await confirmInApp("Remover esta key do estoque? Essa ação não pode ser desfeita."))return;
                const update=await api("/api/commerce/stock/remove",{store_id:id,variant_id:v.id,stock_id:item.id});if(update.announcement==="pending")toast("Estoque salvo; atualize o anúncio manualmente.");
                await refreshKeys();
              },true));
              stockList.append(line);
            }
          }
          stockTools.addEventListener("toggle",()=>{if(stockTools.open)refreshKeys().catch(e=>toast(e.message));});
          row.append(stockTools);
        }
        if(v)row.append(button(v.infinite_stock?"Desativar estoque infinito":"Ativar estoque infinito",async()=>{if(variants.some(x=>x.keys.value.trim()))throw Error("Salve as novas keys antes de alterar o modo.");const update=await api("/api/commerce/stock/mode",{store_id:id,variant_id:v.id,infinite:!v.infinite_stock});if(update.announcement==="pending")toast("Modo salvo; atualize o anúncio manualmente.");await load();const updated=data.products.find(x=>x.id===product.id);if(updated)await openEditor(updated);}));
        else row.append(button("Remover variação",()=>{if(variants.length>1){variants.splice(variants.indexOf(entry),1);row.remove();}}));
        rows.append(row);
        entry.variantNameField=variantNameField;
        entry.removeButton=row.querySelector("button:last-child");
      }
      const previous=data.variants.filter(v=>v.product_id===product?.id);if(previous.length)previous.forEach(addVariant);else addVariant(null);
      const addRow=button("+ Adicionar variação",()=>{if(variants.length<25)addVariant(null);});addRow.hidden=!multiple.checked;
      function syncVariationFields(){addRow.hidden=!multiple.checked;for(const v of variants){v.variantNameField.hidden=!multiple.checked;if(v.removeButton&&v.removeButton.textContent==="Remover variação")v.removeButton.hidden=!multiple.checked;}}
      multiple.addEventListener("change",()=>{if(!multiple.checked&&variants.length>1){multiple.checked=true;alert("Remova as novas variações primeiro. As existentes são preservadas.");}syncVariationFields();});syncVariationFields();
      const save=button("Salvar produto",async()=>{if(!channels.value)throw Error("Selecione o canal.");const saved=await api("/api/commerce/products",{store_id:id,product_id:product?.id,channel_id:channels.value,name:name.value,description:description.value,image_url:image.value,color:color.value,button_text:label.value,has_variations:multiple.checked,variants:variants.map(v=>({id:v.id,name:v.n.value,price_cents:Math.round(Number(v.price.value)*100),keys:v.keys.value,infinite:v.infinite.checked}))});await load();status.textContent=saved.announcement==="updated"?"Produto, estoque e anúncio atualizados.":saved.announcement==="pending"?"Produto e estoque salvos; atualize o anúncio manualmente.":"Produto e estoque salvos. Publique quando desejar.";});
      const basic=node("div",undefined,"product-fields");basic.append(field("Nome",name),field("Canal de vendas",channels),field("Descrição",description));
      const appearance=node("details",undefined,"product-section");appearance.append(node("summary","Aparência do anúncio"),field("Imagem (link HTTPS)",image),field("Cor da barra lateral",color),field("Texto do botão",label),preview);
      const inventory=node("details",undefined,"product-section");inventory.open=true;inventory.append(node("summary","Preço e estoque"),field("Usar variações",multiple),rows,addRow);
      const actions=node("div",undefined,"product-actions");actions.append(save,button("Cancelar",()=>editor.replaceChildren()));
      form.append(basic,appearance,inventory,actions);
      form.scrollIntoView({behavior:"smooth",block:"start"});
      const result=await api("/api/store/channels?product=1&store="+encodeURIComponent(id));if(!editor.contains(form)||stores.value!==id)return;
      for(const c of result.channels){const o=new Option("#"+c.name+(c.available?"":" — sem permissão"),c.id);o.disabled=!c.available;channels.append(o);}channels.value=product?.channel_id||"";channels.disabled=Boolean(product?.message_id);
    }
    stores.addEventListener("change",()=>load().catch(e=>status.textContent=e.message));
    api("/api/store/channels").then(d=>{for(const s of d.stores.filter(s=>s.id===ZYNOX.store?.id))stores.append(new Option(s.name,s.id));if(ZYNOX.store){stores.value=ZYNOX.store.id;stores.disabled=true;}status.textContent=d.stores.length?"Selecione a loja.":"Vincule uma loja em Servidores.";if(ZYNOX.store)return load();}).catch(e=>status.textContent=e.message);
    return;
  }

  if (page === "payments") {
    const box=panel("Notificações de vendas","Escolha onde e como as compras confirmadas serão anunciadas no Discord.");
    const stores=select([["","Selecione a loja"]]),status=node("p","Carregando lojas..."),list=node("div");
    const config=node("div",undefined,"sale-config");
    const manual=node("details",undefined,"product-section");manual.append(node("summary","Conferir pagamentos Pix manual"),list);
    box.append(config,status,manual);main.append(box);
    const channel=select([["","Selecione o canal"]]),style=select([["classic","Clássico"],["compact","Compacto"],["premium","Premium"]]),preview=node("div",undefined,"control-item"),settingsStatus=node("p","Carregando canais...");
    const examples={
      classic:"🎉 Nova venda confirmada!\nProduto: Gerador de Sensi\nComprador: @cliente\nValor: R$ 20,00",
      compact:"💜 Venda realizada\n@cliente comprou Gerador de Sensi por R$ 20,00.",
      premium:"✦ ZYNOX • VENDA APROVADA\n🛍️ Gerador de Sensi\n👤 @cliente\n💰 Receita bruta: R$ 20,00"
    };
    const presets=node("div",undefined,"zynox-notification-presets");
    const templates=[["classic","Clássico"],["compact","Compacto"],["premium","Premium"]];
    const presetUrl=id=>"/notification-"+id+".svg";
    const renderPresets=()=>{presets.replaceChildren();for(const [id,title] of templates){const card=node("button",undefined,"zynox-notification-preset");card.type="button";card.dataset.style=id;card.setAttribute("aria-pressed",String(imageUrl.value===presetUrl(id)));const picture=node("img");picture.src=presetUrl(id);picture.alt="Modelo visual "+title;picture.loading="lazy";card.append(picture,node("strong",title));card.addEventListener("click",()=>{style.value=id;imageUrl.value=presetUrl(id);show();renderPresets();});presets.append(card);}};
    const imageUrl=input("https://exemplo.com/imagem.gif","url");imageUrl.placeholder="Link direto da imagem ou GIF (HTTPS)";
    const imagePicker=input("","file");imagePicker.accept="image/png,image/jpeg,image/webp,image/gif";imagePicker.style.display="none";
    const uploadStatus=node("p","Envie uma imagem do celular ou informe o link direto.");
    const uploadButton=button("Escolher imagem ou GIF do celular",()=>imagePicker.click());
    imagePicker.addEventListener("change",async()=>{
      const file=imagePicker.files?.[0];if(!file)return;
      const localPreview=URL.createObjectURL(file);imagePreview.src=localPreview;imagePreview.style.display="block";uploadStatus.textContent="Prévia local carregada. Enviando imagem...";
      if(file.size>5*1024*1024){uploadStatus.textContent="Limite de 5 MB.";return;}
      uploadStatus.textContent="Enviando imagem...";
      try{
        const response=await fetch("/api/media/sales?store="+encodeURIComponent(ZYNOX.store.id),{method:"POST",headers:{"Content-Type":file.type},body:file});
        const data=await response.json();if(!response.ok)throw Error(data.error||"Falha no envio.");
        imageUrl.value=data.url;show();renderPresets();uploadStatus.textContent="Imagem enviada. Clique em Salvar notificações.";
      }catch(e){uploadStatus.textContent=e.message+" A prévia é local e não foi salva.";}
    });
    const imagePreview=node("img");imagePreview.alt="Prévia da imagem";imagePreview.style.cssText="display:none;max-width:100%;max-height:240px;object-fit:contain;border-radius:12px";
    const show=()=>{preview.textContent=examples[style.value];const url=imageUrl.value.trim();imagePreview.style.display=/^(https:\/\/|\/notification-(classic|compact|premium)\.svg$)/i.test(url)?"block":"none";if(imagePreview.style.display==="block")imagePreview.src=url;};style.addEventListener("change",()=>{show();renderPresets();});imageUrl.addEventListener("input",()=>{show();renderPresets();});imageUrl.value=presetUrl(style.value);show();renderPresets();preview.style.whiteSpace="pre-line";

    const editToggle=node("input");editToggle.type="checkbox";editToggle.checked=false;
    const editToggleLabel=node("label"," Ativar edição de texto");editToggleLabel.style.cssText="display:flex;align-items:center;gap:10px;font-weight:700;cursor:pointer;margin:16px 0";editToggleLabel.prepend(editToggle);
    const editSection=node("div");editSection.style.display="none";
    editToggle.addEventListener("change",()=>{editSection.style.display=editToggle.checked?"block":"none";renderOverlay();});
    const editTitle=node("h3","Editar texto na imagem");
    const editText=node("textarea",undefined,"control-input");editText.rows=3;editText.value="PAGAMENTO CONFIRMADO\nProduto: {produto}\nCliente: {cliente}\nValor: {valor}";
    const editHint=node("p","Arraste o texto na prévia para posicionar. Use {produto}, {cliente} e {valor} como exemplos. Para gravar o texto na imagem, é necessário o armazenamento R2.");
    const textSize=input("","number");textSize.min="12";textSize.max="90";textSize.value="30";
    const textColor=input("","color");textColor.value="#ffffff";
    const textX=input("","range");textX.min="0";textX.max="100";textX.value="50";
    const textY=input("","range");textY.min="0";textY.max="100";textY.value="50";
    const imageStage=node("div");imageStage.style.cssText="position:relative;display:none;width:100%;max-width:540px;overflow:hidden;border-radius:12px;touch-action:none;background:#120b26";
    const stageImage=node("img");stageImage.style.cssText="display:block;width:100%;height:auto;max-height:420px;object-fit:contain";
    const overlay=node("div");overlay.style.cssText="position:absolute;white-space:pre-line;max-width:94%;text-align:center;transform:translate(-50%,-50%);font-weight:800;text-shadow:0 2px 7px #000,0 0 3px #000;cursor:grab;touch-action:none;overflow-wrap:anywhere";
    imageStage.append(stageImage,overlay);
    const renderOverlay=()=>{
      overlay.style.display=editToggle.checked?"block":"none";
      overlay.textContent=editText.value.replaceAll("{produto}","Gerador de Sensi").replaceAll("{cliente}","@cliente").replaceAll("{valor}","R$ 20,00");
      overlay.style.left=textX.value+"%";overlay.style.top=textY.value+"%";
      overlay.style.color=textColor.value;overlay.style.fontSize=Math.max(10,Number(textSize.value)||30)*Math.min(imageStage.clientWidth||360,540)/540+"px";
      const source=imagePreview.src;imageStage.style.display=imagePreview.style.display==="block"?"block":"none";
      if(source&&stageImage.src!==source)stageImage.src=source;
    };
    for(const control of [editText,textSize,textColor,textX,textY])control.addEventListener("input",renderOverlay);
    overlay.addEventListener("pointerdown",event=>{event.preventDefault();overlay.setPointerCapture(event.pointerId);});
    overlay.addEventListener("pointermove",event=>{
      if(!editToggle.checked||!overlay.hasPointerCapture(event.pointerId))return;
      const rect=imageStage.getBoundingClientRect();
      textX.value=String(Math.round(Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100))));
      textY.value=String(Math.round(Math.max(0,Math.min(100,(event.clientY-rect.top)/rect.height*100))));
      renderOverlay();
    });
    const exportButton=button("Aplicar texto à imagem",async()=>{
      if(!editToggle.checked)throw Error("Ative a edição de texto antes de aplicar.");
      if(!stageImage.complete||!stageImage.naturalWidth)throw Error("Aguarde a imagem carregar.");
      const canvas=document.createElement("canvas");canvas.width=stageImage.naturalWidth;canvas.height=stageImage.naturalHeight;
      const ctx=canvas.getContext("2d");ctx.drawImage(stageImage,0,0);
      const scale=canvas.width/540;const size=Math.max(12,Number(textSize.value)||30)*scale;
      ctx.fillStyle=textColor.value;ctx.strokeStyle="#000000";ctx.lineWidth=Math.max(2,4*scale);ctx.font="800 "+size+"px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
      const lines=overlay.textContent.split("\n");const cx=canvas.width*Number(textX.value)/100,cy=canvas.height*Number(textY.value)/100;
      const wrap=[];for(const line of lines){let current="";for(const word of line.split(/\s+/)){const next=current?current+" "+word:word;if(ctx.measureText(next).width>canvas.width*.88&&current){wrap.push(current);current=word;}else current=next;}wrap.push(current);}
      const start=cy-(wrap.length-1)*size*1.18/2;wrap.forEach((line,i)=>{const y=start+i*size*1.18;ctx.strokeText(line,cx,y);ctx.fillText(line,cx,y);});
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("Não foi possível criar a imagem.");
      const response=await fetch("/api/media/sales?store="+encodeURIComponent(ZYNOX.store.id),{method:"POST",headers:{"Content-Type":"image/png"},body:blob});
      const data=await response.json();if(!response.ok)throw Error(data.error||"Falha ao enviar imagem.");
      imageUrl.value=data.url;imagePreview.src=data.url;uploadStatus.textContent="Imagem editada enviada. Agora clique em Salvar notificações.";renderPresets();renderOverlay();
    });
    const refreshEditor=()=>{renderOverlay();};
    imagePreview.addEventListener("load",refreshEditor);
    stageImage.addEventListener("load",renderOverlay);
    imageUrl.addEventListener("input",()=>requestAnimationFrame(renderOverlay));
    style.addEventListener("change",()=>requestAnimationFrame(renderOverlay));
    presets.addEventListener("click",()=>requestAnimationFrame(renderOverlay));
    imagePicker.addEventListener("change",()=>setTimeout(renderOverlay,100));
    requestAnimationFrame(renderOverlay);
    editSection.append(editTitle,field("Texto da imagem",editText),editHint,field("Tamanho da fonte",textSize),field("Cor do texto",textColor),field("Posição horizontal",textX),field("Posição vertical",textY),imageStage,exportButton);
    config.append(node("h3","Canal de confirmação de compras"),field("Canal do Discord",channel),node("h3","Escolha um modelo pronto"),presets,field("Imagem ou GIF da notificação",imageUrl),uploadButton,imagePicker,uploadStatus,node("h3","Prévia da imagem da notificação"),imagePreview,editToggleLabel,editSection,button("Salvar notificações",async()=>{if(!channel.value)throw Error("Selecione primeiro o canal do Discord para publicar as notificações.");await api("/api/commerce/sale-notifications",{store_id:ZYNOX.store.id,channel_id:channel.value,template:style.value,image_url:imageUrl.value.trim()});settingsStatus.textContent="Canal e modelo salvos."; }),settingsStatus);
    Promise.all([api("/api/store/channels?store="+encodeURIComponent(ZYNOX.store.id)),api("/api/commerce/sale-notifications?store="+encodeURIComponent(ZYNOX.store.id))]).then(([d,n])=>{for(const c of d.channels){const o=new Option("#"+c.name+(c.available?"":" (sem permissão)"),c.id);o.disabled=!c.available;channel.append(o);}if(!n.settings&&d.channels.filter(c=>c.available).length===1)channel.value=d.channels.find(c=>c.available).id;if(n.settings){channel.value=n.settings.channel_id;style.value=n.settings.template;imageUrl.value=n.settings.image_url||presetUrl(style.value);show();renderPresets();}settingsStatus.textContent=n.migration_needed?"É necessário aplicar as migrações 0007 e 0010 no banco D1.":"Selecione um canal e salve o modelo.";}).catch(e=>settingsStatus.textContent=e.message);
    async function load(){
      const id=stores.value;list.replaceChildren();if(!id)return;
      const [d,m]=await Promise.all([api("/api/commerce/overview?store="+encodeURIComponent(id)),api("/api/commerce/manual-pix?store="+encodeURIComponent(id))]);
      if(stores.value!==id)return;
      list.append(node("h3","Pix manual"),node("p",m.settings?.enabled?"Ativo — recebimento direto no banco cadastrado.":"Desativado."),button("Configurar chave Pix",()=>navigate("gateways")),node("h3","Pedidos Pix manual"));
      for(const o of m.orders){
        const card=node("div",undefined,"control-item");
        card.append(node("strong","Pedido "+o.order_id),node("p","R$ "+(o.amount_cents/100).toFixed(2).replace(".",",")),node("p",o.status==="confirmed"?"Confirmado pelo vendedor":o.status==="pending"?"Aguardando conferência bancária":"Cancelado"));
        if(o.status==="pending"&&o.order_status==="pending"){
          const ref=input("ID da transação Pix (EndToEndId)"),verified=input("","checkbox");ref.maxLength=32;
          card.append(field("ID da transação no extrato",ref),field("Conferi o crédito e o valor na minha conta bancária",verified),button("Confirmar recebimento",async()=>{if(!verified.checked)throw Error("Confira o extrato primeiro.");if(!await confirmInApp("Confirma que o valor foi recebido na sua conta?"))return;const result=await api("/api/commerce/manual-pix/confirm",{store_id:id,order_id:o.order_id,bank_reference:ref.value,verified:true});toast(result.delivery==="delivered"?"Pagamento confirmado e entrega concluída.":"Pagamento confirmado; entrega ainda pendente.",true);await load();}));
        }
        if(o.status==="confirmed"){
          const deliveryLabels={paid:"Entrega pendente",delivering:"Entrega em análise — não reenvie até verificar",delivered:"Produto entregue"};
          card.append(node("p",deliveryLabels[o.order_status]||"Status: "+o.order_status));
          if(o.order_status==="paid")card.append(button("Reenviar produto",async()=>{const result=await api("/api/commerce/manual-pix/retry-delivery",{store_id:id,order_id:o.order_id});await load();status.textContent=result.delivery==="delivered"?"Produto entregue com sucesso.":"Entrega ainda pendente. Confira as permissões e a DM do comprador.";}));
        }
        list.append(card);
      }if(!m.orders.length)list.append(node("p","Nenhum pedido manual."));
      list.append(node("h3","Cobranças automáticas — ambiente de testes"));
      for(const o of d.orders.filter(o=>!m.orders.some(mo=>mo.order_id===o.id))){
        const card=node("div",undefined,"control-item");card.append(node("strong","Pedido "+o.id),node("p",o.status+" • R$ "+(o.total_cents/100).toFixed(2).replace(".",",")));
        if(o.status==="pending"){const name=input("Nome do comprador"),email=input("E-mail do comprador","email"),result=node("div");card.append(field("Nome",name),field("E-mail",email),button("Gerar Pix de teste",async()=>{const p=await api("/api/commerce/pix",{store_id:id,order_id:o.id,buyer_name:name.value,buyer_email:email.value});result.replaceChildren(node("p","Pix copia e cola:"),node("textarea",p.payment.pix_code,"control-input"),button("Copiar Pix",()=>navigator.clipboard.writeText(p.payment.pix_code)));}),result);}list.append(card);
      }status.textContent="Pedidos atualizados.";
    }
    stores.addEventListener("change",()=>load().catch(e=>status.textContent=e.message));
    api("/api/store/channels").then(d=>{for(const s of d.stores.filter(s=>s.id===ZYNOX.store?.id))stores.append(new Option(s.name,s.id));if(ZYNOX.store){stores.value=ZYNOX.store.id;stores.disabled=true;}status.textContent="Servidor selecionado.";if(ZYNOX.store)return load();}).catch(e=>status.textContent=e.message);return;
  }

  if (page === "wallet") {
    const box=panel("ZYNOX WALLET","");
    const message=node("h2","EM BREVE !");
    message.style.cssText="text-align:center;color:#C084FC;font-size:clamp(1.8rem,6vw,2.8rem);letter-spacing:.08em;padding:64px 12px;";
    box.append(message);
    main.append(box);
    return;
  }

  if (page === "gateways") {
    const box=panel("Gateways e bancos","Escolha a opção abaixo.");
    const nav=node("div",undefined,"control-navigation"),content=node("div");
    const options=[["pix","Pix manual"],["banks","Bancos"],["gateways","Gateways"]];
    const banks=[["nubank","Nubank"],["mercadopago","Mercado Pago"],["picpay","PicPay"],["itau","Itaú"],["inter","Banco Inter"],["bradesco","Bradesco"],["caixa","Caixa"],["bb","Banco do Brasil"],["santander","Santander"],["other","Outro banco"]];
    let tab="pix",selectedBank="nubank",bankLoaded=false;
    const bankNames=Object.fromEntries(banks);
    function render(){
      content.replaceChildren();nav.replaceChildren();
      for(const [key,title] of options){const b=button(title,()=>{tab=key;render();});if(key===tab)b.classList.add("selected");nav.append(b);}
      if(tab==="gateways"){content.append(node("h3","Gateways"),node("p","EM BREVE !"));return;}
      if(tab==="banks"){
         content.append(node("h3","Bancos — configuração Pix manual"),node("p","Escolha seu banco e cadastre a chave Pix. O cadastro não conecta a conta bancária nem consulta saldos."));
         const grid=node("div",undefined,"zynox-bank-grid");
         for(const [id,name] of banks){const b=button(name,()=>{selectedBank=id;bankLoaded=true;render();});if(id===selectedBank)b.classList.add("selected");grid.append(b);}
         content.append(grid);
       }
       const status=node("p","Carregando configuração...");
       content.append(node("h3",tab==="banks"?"Informações do banco":"Pix manual"),node("p","Banco: "+bankNames[selectedBank]),status);
       api("/api/commerce/manual-pix?store="+encodeURIComponent(ZYNOX.store.id)).then(m=>{
        if(tab!=="pix"&&tab!=="banks")return;
        const type={value:"CPF"},typeChoice=node("div",undefined,"zynox-choice"),typeButton=button("CPF ▾",()=>{typeOptions.hidden=!typeOptions.hidden;}),typeOptions=node("div",undefined,"zynox-choice-options");
         for(const [code,label] of [["CPF","CPF"],["CNPJ","CNPJ"],["EMAIL","E-mail"],["PHONE","Telefone (+55)"],["EVP","Chave aleatória"]])typeOptions.append(button(label,()=>{type.value=code;typeButton.textContent=label+" ▾";typeOptions.hidden=true;}));
         typeOptions.hidden=true;typeChoice.append(typeButton,typeOptions);
         const key=input("Sua chave Pix"),recipient=input("Nome do titular"),city=input("Cidade do titular (opcional)"),consent=input("","checkbox");city.maxLength=80;
        if(m.settings){if(!bankLoaded){selectedBank=m.settings.bank;bankLoaded=true;render();return;}if(m.settings.bank===selectedBank){type.value=m.settings.key_type;typeButton.textContent=({"CPF":"CPF","CNPJ":"CNPJ","EMAIL":"E-mail","PHONE":"Telefone (+55)","EVP":"Chave aleatória"}[type.value]||"CPF")+" ▾";key.value=m.settings.pix_key;recipient.value=m.settings.recipient;city.value=m.settings.merchant_city||"";}}
        status.textContent=m.settings?.enabled&&m.settings.bank===selectedBank?"Pix manual cadastrado para "+bankNames[selectedBank]+" — sem conexão bancária automática":"Banco ainda não cadastrado";
        content.append(field("Tipo de chave",typeChoice),field("Chave Pix",key),field("Titular da conta",recipient),field("Cidade para QR Code Pix (opcional)",city),field("Autorizo mostrar a chave privadamente aos compradores",consent),button("Salvar Pix manual",async()=>{
          await api("/api/commerce/manual-pix",{store_id:ZYNOX.store.id,bank:selectedBank,key_type:type.value,pix_key:key.value,recipient:recipient.value,merchant_city:city.value,accept_disclosure:consent.checked});toast("Pix manual salvo. Não é uma conexão bancária automática.",true);bankLoaded=true;render();
        }));
        if(m.settings?.enabled)content.append(button("Desativar Pix manual",async()=>{await api("/api/commerce/manual-pix",{store_id:ZYNOX.store.id,enabled:false});render();}));
      }).catch(e=>toast(e.message));
    }
    box.append(nav,content);main.append(box);render();return;
  }

  if (["sales","customers","coupons","tickets","reports"].includes(page)) {
    const descriptions={sales:"Acompanhe os pedidos e as vendas da sua loja.",customers:"Consulte seus clientes e o histórico de compras.",coupons:"Gerencie os cupons da sua loja.",tickets:"Acompanhe os chamados registrados.",reports:"Indicadores de pedidos e vendas da loja."};
    const box=panel(pageNames[page],descriptions[page]);
    const stores=select([["","Selecione a loja"]]),status=node("p","Carregando lojas..."),list=node("div");
    box.append(status,list);main.append(box);
    const money=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(n||0)/100);
    const labels={pending:"Pendente",paid:"Vendido — entrega pendente",delivering:"Vendido — entrega em andamento",delivered:"Vendido — entregue",cancelled:"Cancelado",expired:"Expirado",open:"Aberto",closed:"Fechado"};
    const card=(title,...lines)=>{const c=node("div",undefined,"control-item");c.append(node("h3",title),...lines.map(x=>node("p",x)));return c;};
    function metrics(items){const grid=node("div",undefined,"control-grid");for(const [label,value] of items){const c=node("div",undefined,"control-stat");c.append(node("p",label),node("h2",String(value)));grid.append(c);}return grid;}
    async function load(){
      const id=stores.value;list.replaceChildren();if(!id)return;
      status.textContent="Consultando registros...";
      const d=await api("/api/commerce/overview?store="+encodeURIComponent(id));if(stores.value!==id)return;
      status.textContent="Dados da loja atualizados.";
      if(page==="sales"||page==="reports"){
        const m=d.stats;
        list.append(metrics([["Valor bruto confirmado",money(m.sales_cents)],["Pedidos",m.orders],["Pagos ou entregues",m.paid],["Pendentes",m.pending],["Entregues",m.delivered],["Clientes",m.customers]]));
        if(page==="reports"){list.append(node("p","Ticket médio confirmado: "+money(m.paid?m.sales_cents/m.paid:0)),node("p","Indicadores acumulados. Incluem vendas de teste, quando existentes; não representam saldo bancário nem lucro líquido."));return;}
        const filter=select([["","Todos os status"],["pending","Pendentes"],["paid","Pagos"],["delivered","Entregues"],["cancelled","Cancelados"],["expired","Expirados"]]),search=input("Buscar produto, cliente ou pedido"),results=node("div");
        const render=()=>{results.replaceChildren();const q=search.value.trim().toLowerCase();const items=d.orders.filter(o=>(!filter.value||o.status===filter.value)&&(!q||[o.id,o.username,o.product_name,o.variant_name].some(x=>String(x||"").toLowerCase().includes(q))));for(const o of items)results.append(card(o.product_name||"Pedido",o.variant_name||"Padrão","Cliente: "+(o.username||"—"),"Valor: "+money(o.total_cents),"Status: "+(labels[o.status]||o.status),"Data: "+formatDate(o.created_at),"ID: "+o.id));if(!items.length)results.append(node("p","Nenhum pedido encontrado."));};
        filter.addEventListener("change",render);search.addEventListener("input",render);
        list.append(node("h3","Últimos 100 pedidos"),field("Filtrar status",filter),field("Buscar",search),results);render();
      }else if(page==="customers"){
        const search=input("Buscar nome ou ID do Discord"),results=node("div");
        list.append(metrics([["Total de clientes",d.stats.customers]]),field("Buscar cliente",search),node("p","Até 100 clientes recentes."),results);
        const render=()=>{results.replaceChildren();const q=search.value.trim().toLowerCase();const items=d.customers.filter(c=>[c.username,c.discord_id].some(x=>String(x||"").toLowerCase().includes(q)));for(const c of items)results.append(card(c.username||"Cliente","Discord: "+c.discord_id,"Pedidos: "+c.orders,"Compras confirmadas: "+money(c.spent_cents),"Cadastro: "+formatDate(c.created_at)));if(!items.length)results.append(node("p","Nenhum cliente encontrado."));};search.addEventListener("input",render);render();
      }else if(page==="coupons"){
        const chooser=node("div"),form=node("div"),products=await api("/api/commerce/products?store="+encodeURIComponent(id));
        const active=products.products.filter(p=>p.status!=="archived");
        list.append(node("h3","Escolha um produto para aplicar desconto"),chooser,form);
        if(!active.length){chooser.append(node("p","Cadastre um produto primeiro."));return;}
        const productSelect=select([["","Selecione um produto"],["*","Todos os produtos"],...active.map(p=>[p.id,p.name])]);
        const showForm=()=>{
          form.replaceChildren();
          if(!productSelect.value)return;
          const p=active.find(x=>x.id===productSelect.value)||{id:"*",name:"todos os produtos"};
          const code=input("Ex.: PROMO10"),discount=input("Valor do desconto","number"),kind=select([["percent","Percentual (%)"],["fixed","Valor fixo (R$)"]]);discount.min="0.01";discount.step="0.01";const perCustomer=input("Sem limite","number");perCustomer.min="1";perCustomer.step="1";
          const limit=input("Sem limite","number");limit.min="1";limit.max="1000000";const expires=input("Sem validade","datetime-local");
          form.append(node("h3","Criar cupom para "+p.name),field("Código do cupom",code),field("Tipo de desconto",kind),field("Valor do desconto",discount),field("Limite por cliente (opcional)",perCustomer),field("Limite de usos (opcional)",limit),field("Validade (opcional, horário local)",expires),button("Criar cupom",async()=>{await api("/api/commerce/coupons",{store_id:id,product_id:p.id==="*"?null:p.id,all_products:p.id==="*",code:code.value,discount:kind.value==="percent"?Number(discount.value):1,fixed_cents:kind.value==="fixed"?Math.round(Number(discount.value)*100):null,per_customer_limit:perCustomer.value||null,max_uses:limit.value||null,expires_at:expires.value?new Date(expires.value).toISOString():null});await load();}));
        };
        productSelect.addEventListener("change",showForm);
        chooser.append(field("Produto",productSelect));
        list.append(node("h3","Cupons cadastrados"));
        for(const c of d.coupons){
          const p=active.find(x=>x.id===c.product_id);
          const couponCard=card(c.code,"Produto: "+(c.all_products?"Todos os produtos":p?.name||"Cupom antigo sem produto definido"),"Desconto: "+(c.fixed_cents!=null?money(c.fixed_cents):c.discount+"%"),"Limite por cliente: "+(c.per_customer_limit??"Ilimitado"),"Status: "+(c.active?"Ativo":"Inativo"),"Usos: "+c.uses+" / "+(c.max_uses??"Ilimitado"),"Validade: "+(c.expires_at?formatDate(c.expires_at):"Sem validade"));
          couponCard.append(button(c.active?"Desativar":"Ativar",async()=>{await api("/api/commerce/coupons/toggle",{store_id:id,coupon_id:c.id,active:!c.active});await load();}));list.append(couponCard);
        }
        if(!d.coupons.length)list.append(node("p","Nenhum cupom cadastrado."));
        const history=node("section",undefined,"panel"),historyStatus=node("p","Consultando histórico..."),historyRows=node("div");
        historyStatus.setAttribute("role","status");
        history.append(node("h3","Desempenho dos cupons"),historyStatus,historyRows);list.append(history);
        try{
          const h=await api("/api/commerce/coupons/history?store="+encodeURIComponent(id));
          if(stores.value!==id||!history.isConnected)return;
          const s=h.stats;
          historyStatus.textContent="Indicadores acumulados · últimos 100 registros abaixo.";
          history.append(metrics([["Reservas com cupom",s.reservations],["Usos devolvidos",s.released],["Compras confirmadas",s.paid],["Descontos confirmados",money(s.discount_cents)],["Receita bruta confirmada",money(s.revenue_cents)]]));
          const searchHistory=input("Buscar cupom, pedido, cliente ou produto"),statusFilter=select([["","Todos"],["pending","Pendente"],["paid","Pago"],["delivering","Em envio"],["delivered","Entregue"],["expired","Expirado"],["cancelled","Cancelado"]]),items=node("div");
          historyRows.replaceChildren();history.append(field("Buscar no histórico",searchHistory),field("Status do pedido",statusFilter),items);
          const renderHistory=()=>{items.replaceChildren();const q=searchHistory.value.trim().toLowerCase();const matches=h.rows.filter(r=>(!statusFilter.value||r.status===statusFilter.value)&&(!q||[r.code,r.order_id,r.username,r.product_name].some(x=>String(x||"").toLowerCase().includes(q))));
          for(const r of matches)items.append(card(r.code,"Produto: "+r.product_name,"Cliente: "+(r.username||"—"),"Desconto: "+money(r.discount_cents),"Total: "+money(r.total_cents),"Status: "+(labels[r.status]||r.status),"Pedido: "+r.order_id,"Data: "+formatDate(r.created_at),"Utilização: "+(r.released_at?"Devolvida":"Registrada")));
          if(!matches.length)items.append(node("p","Nenhuma utilização encontrada."));};
          searchHistory.addEventListener("input",renderHistory);statusFilter.addEventListener("change",renderHistory);renderHistory();
        }catch(e){historyStatus.textContent="Histórico indisponível: "+e.message;}

        list.append(node("p","Cupons são aplicados antes de gerar o Pix no Discord, após a atualização do banco. Reservas expiradas sem registro de pagamento devolvem a utilização após a verificação automática."));
      }else{
        const announcements=node("div"),editor=node("div");
        const channels=await api("/api/store/channels?store="+encodeURIComponent(id));
        const available=channels.channels.filter(c=>c.available);
        const panelData=await api("/api/commerce/ticket-panels?store="+encodeURIComponent(id));
        list.append(button("+ Criar anúncio de ticket",()=>openTicketEditor()),announcements,editor);
        function openTicketEditor(existing=null){
          editor.replaceChildren();
          const form=panel(existing?"Editar anúncio":"Novo anúncio de tickets","Configure a mensagem e as opções de atendimento.");
          const channel=select([["","Selecione o canal"],...available.map(c=>[c.id,"#"+c.name])]);
          const title=input("Título do anúncio"),description=node("textarea");description.className="control-input";description.rows=4;description.placeholder="Mensagem que aparece no Discord";
          const mode=select([["buttons","Botões"],["select","Tabelinha (menu suspenso)"]]),items=node("div");
          title.value=existing?.title||"Central de atendimento";description.value=existing?.description||"Selecione uma opção para abrir seu ticket.";
          if(existing){channel.value=existing.channel_id;channel.disabled=true;mode.value=existing.mode;}
          const rows=[];
          function addOption(data={label:"",color:"roxo",description:""}){
            if(rows.length>=5){toast("Máximo de cinco opções.");return;}
            const wrapper=node("div",undefined,"control-item"),label=input("Ex.: Suporte ou Receber produto"),color=select([["roxo","Roxo"],["cinza","Cinza"],["verde","Verde"],["vermelho","Vermelho"]]),desc=input("Descrição curta (opcional)");
            label.value=data.label||"";color.value=data.color||"roxo";desc.value=data.description||"";
            const row={wrapper,label,color,desc};rows.push(row);
            wrapper.append(field("Nome do botão/opção",label),field("Cor do botão",color),field("Descrição",desc),button("Remover opção",()=>{rows.splice(rows.indexOf(row),1);wrapper.remove();},true));items.append(wrapper);
          }
          for(const option of existing?.options||[{label:"Suporte",color:"roxo"},{label:"Receber produto",color:"verde"}])addOption(option);
          form.append(field("Canal de anúncio",channel),field("Título",title),field("Mensagem",description),field("Formato",mode),node("h3","Botões ou opções"),items,button("+ Adicionar opção",()=>addOption()),button(existing?"Salvar alterações no Discord":"Publicar anúncio no Discord",async()=>{
            await api("/api/commerce/ticket-panels",{store_id:id,panel_id:existing?.id,channel_id:channel.value,title:title.value,description:description.value,mode:mode.value,options:rows.map(x=>({label:x.label.value,color:x.color.value,description:x.desc.value}))});
            toast("Anúncio publicado no Discord.",true);await load();
          }),button("Cancelar",()=>editor.replaceChildren()));
          editor.append(form);
        }
        for(const p of panelData.panels)announcements.append(card(p.title,"Canal: "+(available.find(c=>c.id===p.channel_id)?.name||p.channel_id),"Formato: "+(p.mode==="buttons"?"Botões":"Tabelinha")),button("Editar anúncio",()=>openTicketEditor(p)));
        if(!panelData.panels.length)announcements.append(node("p","Nenhum anúncio de ticket publicado."));
        list.append(node("h3","Tickets abertos"));
        for(const t of d.tickets)list.append(card(t.subject||"Ticket","Status: "+(labels[t.status]||t.status),"Data: "+formatDate(t.created_at),"Canal: "+t.channel_id));
        if(!d.tickets.length)list.append(node("p","Nenhum ticket registrado."));
        list.append(node("p","As cores seguem as quatro opções permitidas pelo Discord. O bot precisa de Gerenciar Canais para criar tickets privados."));
      }
    }
    stores.addEventListener("change",()=>load().catch(e=>status.textContent=e.message));
    api("/api/store/channels").then(d=>{for(const s of d.stores.filter(s=>s.id===ZYNOX.store?.id))stores.append(new Option(s.name,s.id));if(ZYNOX.store){stores.value=ZYNOX.store.id;stores.disabled=true;}status.textContent="Servidor selecionado.";if(ZYNOX.store)return load();}).catch(e=>status.textContent=e.message);
    return;
  }

  if(page==="ai"){renderStudio(main);return;}
  if(page==="flow"){renderFlowPanel(main);return;}
  if(page==="shield"){renderShieldPanel(main);return;}
  if (page === "support") {
    const box=panel("Suporte ZYNOX","Precisa de ajuda? Entre no servidor oficial da ZYNOX e abra um ticket para falar com nossa equipe.");
    box.append(node("p","Você também poderá entrar em contato diretamente pelo WhatsApp quando o número oficial for configurado."));
    const discord=window.ZYNOX_SUPPORT_DISCORD_URL,whatsapp=window.ZYNOX_SUPPORT_WHATSAPP_URL;
    for(const [label,url] of [["Entrar no Discord",discord],["Falar no WhatsApp",whatsapp]]){
      if(url&&/^https:\/\//.test(url)){const link=node("a",label,"control-button");link.href=url;link.target="_blank";link.rel="noopener noreferrer";box.append(link);}
      else{const b=button(label+" — aguardando link oficial",()=>{});b.disabled=true;box.append(b);}
    }
    main.append(box);return;
  }

  if (page === "notifications") {
    const box=panel("Notificações","Avisos da sua conta ZYNOX.");
    const list=node("div"),status=node("p","Carregando...");
    async function load(){const d=await api("/api/notifications");list.replaceChildren();status.textContent=d.unread+" não lidas";for(const n of d.items){const c=node("div",undefined,"control-item");c.append(node("h3",n.title),node("p",n.message),node("p",formatDate(n.created_at)));if(!n.is_read)c.append(button("Marcar como lida",async()=>{await api("/api/notifications/read",{id:n.id});await load();}));list.append(c);}if(!d.items.length)list.append(node("p","Nenhuma notificação."));}
    box.append(status,button("Marcar todas como lidas",async()=>{await api("/api/notifications/read",{all:true});await load();}),button("Atualizar",load),list);main.append(box);load().catch(e=>status.textContent=e.message);return;
  }
  if (["settings","integrations","automations"].includes(page)) {
    const desc={settings:"Personalize os dados da sua loja.",integrations:"Confira as conexões e a disponibilidade dos serviços.",automations:"Acompanhe as entregas automáticas e a configuração de pagamentos."};
    const box=panel(pageNames[page],desc[page]),stores=select([["","Selecione a loja"]]),status=node("p","Carregando lojas..."),content=node("div");
    box.append(status,content);main.append(box);
    const card=(title,...lines)=>{const c=node("div",undefined,"control-item");c.append(node("h3",title),...lines.map(x=>node("p",x)));return c;};
    async function load(){const id=stores.value;content.replaceChildren();if(!id)return;status.textContent="Carregando...";
      const d=await api("/api/commerce/"+page+"?store="+encodeURIComponent(id));if(stores.value!==id)return;status.textContent="Dados atualizados.";
      if(page==="settings"){
        const name=input("Nome da loja");name.value=d.store.name;name.maxLength=100;content.append(field("Nome da loja",name),node("p","Servidor Discord: "+d.store.guild_id),button("Salvar alterações",async()=>{const result=await api("/api/commerce/settings",{store_id:id,name:name.value});ZYNOX.store.name=result.name;updateProfile();status.textContent="Configurações salvas."; }),node("h3","Gerenciar conexão do bot"),node("p","A remoção do bot não apaga o histórico de vendas ou produtos."),button("Remover bot do servidor",async()=>{if(!await confirmInApp("Deseja realmente remover a ZYNOX deste servidor?"))return;await api("/api/server-controls/action",{store_id:id,action:"leave",confirm:true});ZYNOX.store=null;navigate("servers");},true));
      }else if(page==="integrations"){
        content.append(card("Discord","Servidor vinculado: "+d.discord.guild_id,d.discord.bot_configured?"Token do bot configurado":"Token do bot não configurado"),button("Gerenciar servidores",()=>navigate("servers")),node("h3","Provedores de pagamento"));for(const g of d.gateways)content.append(card(g.provider,g.status+(g.is_primary?" — principal":"")));if(!d.gateways.length)content.append(node("p","Nenhum provedor conectado."));content.append(button("Gerenciar gateways",()=>navigate("gateways")),card("ZYNOX Wallet","EM BREVE !"),card("Zynox AI","Ainda não disponível"),node("p","Pagamentos reais não habilitados."));
      }else{
        content.append(card("Entrega por DM",d.delivery.configured?"Credenciais configuradas":"Credenciais pendentes","Entrega de estoque finito após pagamento verificado. Estoque infinito ainda não suportado."),card("Pagamento Pix",d.payments.sandbox_enabled?"Ambiente de testes habilitado":"Cobranças desativadas"),node("h3","Últimos pedidos pagos"));for(const o of d.rows)content.append(card(o.product_name,o.status==="delivered"?"Entregue":"Entrega pendente","Pagamento: "+formatDate(o.paid_at),"Entrega: "+formatDate(o.delivered_at),"Pedido: "+o.id));if(!d.rows.length)content.append(node("p","Nenhuma entrega registrada."));content.append(node("p","A configuração de novas regras automáticas ainda está em desenvolvimento."));
      }
    }
    stores.addEventListener("change",()=>load().catch(e=>status.textContent=e.message));api("/api/store/channels").then(d=>{for(const s of d.stores.filter(s=>s.id===ZYNOX.store?.id))stores.append(new Option(s.name,s.id));if(ZYNOX.store){stores.value=ZYNOX.store.id;stores.disabled=true;}status.textContent="Servidor selecionado.";if(ZYNOX.store)return load();}).catch(e=>status.textContent=e.message);return;
  }

  if (page === "servers") {
    const wrapper=node("section",undefined,"server-entry");
    const head=node("div",undefined,"server-entry-head");
    head.append(node("span","✦ ZYNOX / GERENCIAMENTO","server-eyebrow"),node("h1","Seus servidores"),node("p","Selecione onde deseja gerenciar suas vendas, produtos e automações."));
    const actions=node("div",undefined,"server-entry-actions");
    const invite=node("a","+ Adicionar bot ao Discord","control-button");
    invite.href="https://discord.com/oauth2/authorize?client_id=1575192990132076637&permissions=85008&scope=bot%20applications.commands";
    invite.target="_blank";invite.rel="noopener noreferrer";
    const refresh=button("Atualizar",()=>load());actions.append(invite,refresh);
    const notice=node("p",undefined,"server-entry-notice"),list=node("div",undefined,"server-grid");
    const foot=node("div",undefined,"server-entry-footer");
    foot.append(button("Minha conta",()=>navigate("account")));
    if(isAdmin())foot.append(button("ZYNOX CONTROL",()=>navigate("control")));
    wrapper.append(head,actions,notice,list,foot);main.append(wrapper);
    async function load(){
      notice.textContent="Carregando servidores...";
      list.replaceChildren();
      let data;
      try{data=await api("/api/server-controls");}
      catch(e){notice.textContent="Não foi possível carregar os servidores: "+e.message;list.append(button("Tentar novamente",load));return;}
      notice.textContent=data.controls_ready?"Escolha um servidor para continuar.":"Seus servidores estão disponíveis. Os controles de pausa e remoção precisam da atualização do banco D1.";
      for(const server of data.stores){
        if(server.removed_at)continue;
        const card=node("article",undefined,"server-card");
        const badge=node("span",server.enabled?"● Ativo":"● Pausado","server-status"+(server.enabled?"":" is-paused"));
        const icon=node("div",server.name?.slice(0,2).toUpperCase()||"ZY","server-avatar");
        if(server.icon_url){
          const img=node("img");img.src=server.icon_url;img.alt="Ícone do servidor "+server.name;img.loading="lazy";img.referrerPolicy="no-referrer";img.addEventListener("error",()=>img.remove());icon.append(img);
        }
        const top=node("div",undefined,"server-card-top");top.append(icon,badge);
        card.append(top,node("h2",server.name),node("p","Servidor conectado ao Discord"),node("p",server.enabled_since?"Ativo desde "+formatDate(server.enabled_since):"Adicionado em "+formatDate(server.created_at),"server-date"));
        const controls=node("div",undefined,"server-card-actions");
        controls.append(button("Gerenciar servidor",()=>{ZYNOX.store=server;try{sessionStorage.setItem("zynox:store:"+ZYNOX.user.id,JSON.stringify({id:server.id,name:server.name,guild_id:server.guild_id}));}catch{}updateProfile();navigate("home");}));
        if(data.controls_ready){
          controls.append(button(server.enabled?"Pausar":"Reativar",async()=>{await api("/api/server-controls/action",{store_id:server.id,action:server.enabled?"pause":"resume"});await load();}));
          controls.append(button("Remover",async()=>{if(!await confirmInApp("Remover o bot do servidor? Os registros serão preservados."))return;await api("/api/server-controls/action",{store_id:server.id,action:"leave",confirm:true});if(ZYNOX.store?.id===server.id){ZYNOX.store=null;try{sessionStorage.removeItem("zynox:store:"+ZYNOX.user.id);}catch{}}await load();},true));
        }
        card.append(controls);list.append(card);
      }
      if(!data.stores.some(s=>!s.removed_at)){
        const empty=node("div",undefined,"server-empty");
        empty.append(node("h2","Nenhum servidor conectado"),node("p","Adicione a ZYNOX ao seu Discord e vincule o servidor para começar."));
        list.append(empty);
      }
      try{
        const discord=await api("/api/discord/servers");
        if(discord.needsDiscord)list.append(button("Vincular minha conta Discord",()=>location.href="/auth/discord/link"));
        for(const g of discord.servers||[]){
          const existing=data.stores.find(x=>x.guild_id===g.id);
          if(existing&&!existing.removed_at)continue;
          const card=node("article",undefined,"server-card");
          card.append(node("span","DISPONÍVEL PARA VINCULAR","server-eyebrow"),node("h2",g.name),button("Vincular servidor",async()=>{await api("/api/discord/store/link",{guild_id:g.id,name:g.name});await load();}));
          list.append(card);
        }
      }catch(e){notice.textContent+=" Não foi possível atualizar a lista do Discord; os servidores já vinculados continuam acessíveis.";}
    }
    load();return;
  }

  if (page === "bot") {
    let configuring=!!ZYNOX.botSettingsId;
    const box=panel(configuring?"Configurar bot":"Meus bots",configuring?"Personalize o perfil do seu bot.":"Gerencie os bots conectados à ZYNOX.");
    box.classList.add("bot-settings-compact");main.append(box);
    const content=node("div",undefined,"bot-workspace");box.append(content);
    const status=node("p","Carregando bots...","bot-inline-status");content.append(status);
    const labels={online:"Online",connecting:"Conectando",offline:"Offline",unavailable:"Indisponível"};
    const imageFile=async file=>{if(!file)return null;if(file.size>1024*1024)throw Error("Imagem de até 1 MB.");return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("Falha ao ler imagem."));reader.readAsDataURL(file);});};
    let generation=0;
    function onboarding(){
      content.replaceChildren();
      const form=node("div",undefined,"bot-workspace");
      const server=input("ID do servidor Discord"),token=input("Token do bot","password");server.inputMode="numeric";server.maxLength=22;token.autocomplete="off";
      const message=node("p","Ative o modo desenvolvedor no Discord, copie o ID do servidor e cole acima.","bot-inline-status"),authorize=button("Vincular conta Discord",()=>location.href="/auth/discord/link");authorize.hidden=true;
      const guide=node("a","Criar bot no Discord Developer","bot-subtle-link");guide.href="https://discord.com/developers/applications";guide.target="_blank";guide.rel="noopener noreferrer";
      let validated=null,invited=false;
      const action=button("Validar token",async()=>{
        if(!/^\d{17,22}$/.test(server.value.trim())||!token.value.trim())throw Error("Escolha o servidor e informe o token.");
        if(!validated){validated=await api("/api/custom-bot/validate",{guild_id:server.value.trim(),token:token.value.trim()});action.textContent="Adicionar bot";message.textContent="Token validado: "+validated.name;return;}
        if(!invited){if(!validated.invite_url.startsWith("https://discord.com/oauth2/authorize?"))throw Error("Convite inválido.");window.open(validated.invite_url,"_blank","noopener,noreferrer");invited=true;action.textContent="Concluir conexão";message.textContent="Autorize o convite no Discord e volte para concluir.";return;}
        const result=await api("/api/custom-bot/link",{guild_id:server.value.trim(),token:token.value.trim()});
        if(result.needs_install){invited=false;action.textContent="Adicionar bot";message.textContent="Convite ainda não concluído.";return;}
        token.value="";toast("Bot conectado.",true);ZYNOX.botSettingsId=result.store_id;navigate("bot");
      });
      const reset=()=>{validated=null;invited=false;action.textContent="Validar token";message.textContent="";};
      server.addEventListener("input",reset);token.addEventListener("input",reset);
      form.append(button("← Meus bots",()=>{ZYNOX.botSettingsId=null;navigate("bot");}),field("Servidor Discord",server),authorize,field("Token do bot",token),guide,message,action);
      content.append(form);
      api("/api/custom-bot/list").then(result=>{authorize.hidden=!result.needsDiscord;if(result.needsDiscord)message.textContent="Vincule sua conta Discord antes de continuar.";if(result.stores?.length){const known=select([["","Preencher ID de uma loja existente"],...result.stores.map(s=>[s.guild_id,s.name])]);known.addEventListener("change",()=>{if(known.value){server.value=known.value;reset();}});form.prepend(field("Loja existente (opcional)",known));}}).catch(e=>message.textContent=e.message);
    }
    async function loadSettings(id,host){
      const version=++generation;host.replaceChildren(node("p","Consultando perfil no Discord..."));
      if(!id)return;
      const result=await api("/api/custom-bot/details?store="+encodeURIComponent(id));
      if(version!==generation)return;
      host.replaceChildren();
      const preview=node("div",undefined,"bot-profile-preview");
      const cover=node("div",undefined,"bot-profile-cover");
      if(result.banner_url){const img=node("img");img.src=result.banner_url;img.alt="Banner atual";cover.append(img);}
      const identity=node("div",undefined,"bot-profile-identity"),avatar=node("img");avatar.src=result.avatar_url||"/zynox-logo.svg";avatar.alt="Foto atual do bot";avatar.className="bot-profile-avatar";
      const name=node("div",undefined,"bot-identity");name.append(node("strong",result.name),node("small",result.nickname===null?"Apelido não consultado":result.nickname||"Sem apelido no servidor"));
      const state=result.gateway?.state||"unavailable";identity.append(avatar,name,node("span",labels[state]||"Não verificado","bot-presence "+state));preview.append(cover,identity);host.append(preview);const endpoint=input("Interactions Endpoint URL");endpoint.value=result.interactions_url;endpoint.readOnly=true;const setup=node("section",undefined,"bot-setting-card");setup.append(node("h3","Conexão com Discord"),node("p","Configure esta URL no Discord Developer Portal. A presença online é opcional e não substitui o endpoint."),field("Interactions Endpoint URL",endpoint),button("Copiar URL",()=>navigator.clipboard.writeText(endpoint.value)),node("small","Identidade: "+result.checks.identity+" · Aplicação: "+result.checks.application+" · Servidor: "+result.checks.guild_member));host.append(setup);
      const power=node("section",undefined,"bot-setting-card bot-power-card");
      const powerStatus=node("p",result.gateway?.enabled===false?"Presença permanente desativada.":"Presença permanente habilitada.");
      const powerActions=node("div",undefined,"bot-power-actions");
      const changePower=async action=>{
        if(action!=="disable"&&!await confirmInApp("Ativar presença permanente? Pode consumir franquia da Cloudflare e gerar custos no plano pago. Vendas continuam pelo endpoint HTTP."))return;
        for(const b of powerActions.querySelectorAll("button"))b.disabled=true;
        try{
          const response=await api("/api/custom-bot/power",{store_id:id,action,confirm:true});
          result.gateway=response.gateway;
          powerStatus.textContent=response.gateway.enabled===false?"Presença permanente desativada.":"Presença permanente habilitada.";
          const badge=identity.querySelector(".bot-presence");const state=response.gateway.state;
          badge.textContent=labels[state]||"Não verificado";badge.className="bot-presence "+state;
          toast(action==="disable"?"Gateway desligado.":"Solicitação de conexão enviada.",true);
        }finally{for(const b of powerActions.querySelectorAll("button"))b.disabled=false;}
      };
      powerActions.append(button("Ligar",()=>changePower("enable")),button("Reiniciar",()=>changePower("restart")),button("Desligar",()=>changePower("disable"),true));
      power.append(node("h3","Controle do bot"),powerStatus,powerActions);host.append(power);
      if(result.gateway?.reason)power.append(node("p","Diagnóstico: "+result.gateway.reason));
      const advanced=node("details",undefined,"bot-setting-card");advanced.append(node("summary","Presença, comandos e credenciais"));
      const presence=select([["online","Online"],["idle","Ausente"],["dnd","Não perturbe"],["invisible","Invisível"]]);presence.value=result.gateway?.presence?.status||"online";
      const activity=input("Atividade do bot");activity.maxLength=100;activity.value=result.gateway?.presence?.activities?.[0]?.name||"";
      const activityType=select([["0","Jogando"],["2","Ouvindo"],["3","Assistindo"],["5","Competindo"]]);activityType.value=String(result.gateway?.presence?.activities?.[0]?.type??0);
      advanced.append(field("Presença",presence),field("Tipo de atividade",activityType),field("Atividade",activity),button("Salvar presença",async()=>{await api("/api/custom-bot/presence",{store_id:id,status:presence.value,activity:activity.value,type:Number(activityType.value)});toast("Presença configurada.",true);}),node("p","Última conexão: "+(result.gateway?.lastReady?formatDate(result.gateway.lastReady):"Não registrada")),node("p","Último heartbeat: "+(result.gateway?.lastAck?formatDate(result.gateway.lastAck):"Não registrado")),button("Registrar comandos",async()=>{const r=await api("/api/custom-bot/commands",{store_id:id});toast(r.success?"Comandos registrados.":"Alguns comandos não foram registrados.",r.success);}));
      const replacement=input("Novo token","password");replacement.autocomplete="off";
      advanced.append(field("Substituir token do mesmo bot",replacement),button("Substituir token",async()=>{try{await api("/api/custom-bot/replace-token",{store_id:id,token:replacement.value});toast("Token substituído.",true);}finally{replacement.value="";}}));host.append(advanced);


      const grid=node("div",undefined,"bot-settings-grid"),pickers={};
      for(const kind of ["avatar","banner"]){
        const card=node("section",undefined,"bot-setting-card"),picker=node("input");picker.type="file";picker.accept="image/png,image/jpeg,image/gif,image/webp";picker.setAttribute("aria-label",kind==="avatar"?"Nova foto":"Novo banner");pickers[kind]=picker;
        card.append(node("h3",kind==="avatar"?"Foto de perfil":"Banner"),node("p","Até 1 MB"),picker);grid.append(card);
      }
      const bio=node("textarea");bio.value=result.bio??"";bio.maxLength=400;bio.rows=3;
      const nick=input("Apelido neste servidor");nick.value=result.nickname??"";nick.maxLength=32;
      const bioCard=node("section",undefined,"bot-setting-card"),nickCard=node("section",undefined,"bot-setting-card");
      bioCard.append(field("Biografia",bio));nickCard.append(field("Apelido",nick));grid.append(bioCard,nickCard);host.append(grid);
      const feedback=node("p",Object.values(result.checks).some(x=>x!==200)?"Consulta parcial do Discord; confira os campos antes de salvar.":"","bot-inline-status");feedback.setAttribute("role","status");
      const save=button("Salvar",async()=>{
        const changes={};if(bio.value!==(result.bio??""))changes.bio=bio.value;if(nick.value!==(result.nickname??""))changes.nickname=nick.value;
        for(const kind of ["avatar","banner"]){const file=pickers[kind].files?.[0];if(file)changes[kind]=await imageFile(file);}
        if(!Object.keys(changes).length){feedback.textContent="Nenhuma alteração.";return;}
        const response=await api("/api/custom-bot/save",{store_id:id,changes});
        if(!response.success){const failed=Object.entries(response.results).filter(([,r])=>!r.ok).map(([k,r])=>({avatar:"Foto",banner:"Banner",bio:"Biografia",nickname:"Apelido"}[k]+" (HTTP "+r.status+")"));feedback.textContent="Falha em: "+failed.join(", ")+". As demais alterações podem ter sido salvas.";for(const [k,r] of Object.entries(response.results)){if(!r.ok)continue;if(k==="bio")result.bio=changes.bio;if(k==="nickname")result.nickname=changes.nickname;if(pickers[k])pickers[k].value="";}return;}
        toast("Alterações salvas.",true);if(version===generation)await loadSettings(id,host);
      });
      save.classList.add("bot-save-all");host.append(feedback,save);
    }
    api("/api/custom-bot/list").then(({bots})=>{
      content.replaceChildren();
      if(!configuring){
        const list=node("div",undefined,"bot-list");
        for(const bot of bots){const card=node("article",undefined,"bot-list-item"),identity=node("div",undefined,"bot-identity");identity.append(node("strong",bot.name),node("small",bot.store_name));card.append(identity,button("Configurar",()=>{ZYNOX.botSettingsId=bot.store_id;navigate("bot");}));list.append(card);}
        if(!bots.length)list.append(node("p","Nenhum bot conectado."));
        content.append(list,button("+ Conectar outro bot",onboarding));return;
      }
      if(!bots.length){ZYNOX.botSettingsId=null;onboarding();return;}
      const selector=select(bots.map(b=>[b.store_id,b.name+" · "+b.store_name])),host=node("div",undefined,"bot-workspace");
      if(bots.some(b=>b.store_id===ZYNOX.botSettingsId))selector.value=ZYNOX.botSettingsId;
      else if(bots.some(b=>b.store_id===ZYNOX.store?.id))selector.value=ZYNOX.store.id;
      const load=()=>{ZYNOX.botSettingsId=selector.value;loadSettings(selector.value,host).catch(e=>host.replaceChildren(node("p",e.message)));};
      selector.addEventListener("change",load);content.append(button("← Meus bots",()=>{ZYNOX.botSettingsId=null;navigate("bot");}),field("Bot conectado",selector),host);load();
    }).catch(e=>status.textContent=e.message);
    return;
  }

  if (page === "account") {
    renderAccount();
    return;
  }

  if (page === "plans") {
    renderPlans();
    return;
  }

  if (page === "licenses" && isOwner()) {
    ZYNOX.currentPage = "control";
    renderControl("licenses");
    return;
  }

  main.appendChild(
    panel(
      pageNames[page],
      "Esta funcionalidade está em desenvolvimento."
    )
  );

  window.scrollTo(0, 0);
}

async function logout() {
  try {
    const response = await fetch("/auth/logout", {
      method: "POST",
      credentials: "same-origin"
    });

    if (!response.ok) {
      throw new Error("Não foi possível sair.");
    }

    window.location.replace("/");

  } catch (error) {
    alert(error.message);
  }
}

function setupEvents() {
  element("open-menu")?.addEventListener("click", openMenu);

  element("close-menu")?.addEventListener("click", closeMenu);

  element("overlay")?.addEventListener("click", closeMenu);

  element("logout")?.addEventListener("click", logout);

  document.addEventListener("click", event => {
    const target = event.target.closest("[data-page]");

    if (!target) return;

    event.preventDefault();

    navigate(target.dataset.page);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
}

async function initialize() {
  try {
    const data = await api("/api/me");

    if (!data.authenticated) {
      window.location.replace("/");
      return;
    }

    ZYNOX.user = data.user;
    ZYNOX.subscription = data.subscription;
    ZYNOX.discordProfile = null;
    try{const saved=JSON.parse(sessionStorage.getItem("zynox:store:"+ZYNOX.user.id)||"null");if(saved&&typeof saved.id==="string")ZYNOX.store=saved;}catch{}

    if (!isAdmin() && !ZYNOX.subscription) {
      window.location.replace("/plans");
      return;
    }

    homeContent = element("main-content").innerHTML;

    updateProfile();
    setupEvents();

    if (element("loading")) {
      element("loading").hidden = true;
    }

    if (element("app")) {
      element("app").hidden = false;
    }
    let savedPage="home";try{savedPage=sessionStorage.getItem("zynox:last-page")||"home";}catch{}
    navigate(pageNames[savedPage]?savedPage:"home");
    api("/api/me/profile").then(result=>{if(result.discord_profile){ZYNOX.discordProfile=result.discord_profile;updateProfile();if(ZYNOX.currentPage==="account")renderAccount(true);}}).catch(()=>{});

  } catch (error) {
    const loading = element("loading");

    if (loading) {
      loading.replaceChildren(
        node("p", error.message),

        button("Tentar novamente", () => {
          window.location.reload();
        })
      );
    }
  }
}

document.addEventListener(
  "DOMContentLoaded",
  initialize
);

function renderMonitor(main){
 if(!isOwner())return;
 const box=panel("ZYNOX Monitor","Saúde operacional da plataforma · Verificação programada a cada cinco minutos após a publicação.");
 const status=node("p","Carregando indicadores...");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const cards=node("div",undefined,"monitor-grid");
 const note=node("p","A API do Discord não indica a presença online do bot. Esta tela exibe verificações sob demanda; o histórico programado fica nos logs da Cloudflare.");
 const refresh=node("button","Atualizar indicadores","control-button");refresh.type="button";
 box.append(refresh,status,cards,note);main.append(box);
 const names={database:"Banco de dados",discord_rest:"API do Discord",assets:"Arquivos do site"};
 const labels={operational:"Operacional",unavailable:"Indisponível",not_configured:"Não configurado",rate_limited:"Limite de requisições",authentication_failed:"Falha de autenticação"};
 async function load(){
  refresh.disabled=true;cards.replaceChildren();status.textContent="Verificando serviços...";
  try{
   const data=await api("/api/owner/monitor");
   if(!box.isConnected)return;
   status.textContent=(data.status==="operational"?"Todos os serviços verificados estão operacionais":"Atenção: serviço degradado ou não configurado")+" · "+formatDate(data.checked_at);
   for(const service of data.services||[]){
    const card=node("article",undefined,"monitor-service");
    const state=node("strong",labels[service.status]||"Desconhecido","monitor-state");
    state.dataset.state=service.status;
    card.append(node("h3",names[service.name]||service.name),state,node("p",Number.isFinite(service.latency_ms)?service.latency_ms+" ms":"—"));
    cards.append(card);
   }
  }catch(e){status.textContent="Não foi possível consultar o monitor: "+e.message;}
  finally{refresh.disabled=false;}
 }
 refresh.addEventListener("click",load);load();
}

function renderDeliveryCenter(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("Central de entregas","Acompanhe os pedidos pagos da loja selecionada.");
 const status=node("p","Carregando...");status.setAttribute("role","status");
 const metrics=node("div",undefined,"control-grid"),results=node("div");
 const filter=select([["","Todos"],["paid","Aguardando entrega"],["delivering","Em análise / envio"],["delivered","Entregues"]]);
 const search=input("Buscar produto, cliente ou pedido");
 const refresh=node("button","Atualizar","control-button");refresh.type="button";
 let rows=[];
 const labels={paid:"Aguardando entrega",delivering:"Em análise / envio",delivered:"Entregue"};
 function render(){
  results.replaceChildren();const q=search.value.trim().toLowerCase();
  const items=rows.filter(o=>(!filter.value||o.status===filter.value)&&(!q||[o.id,o.username,o.product_name,o.variant_name].some(x=>String(x||"").toLowerCase().includes(q))));
  for(const o of items){
   const card=node("article",undefined,"control-item");
   card.append(node("h3",o.product_name||"Pedido"),node("p",(o.variant_name||"")+" · "+(o.username||"Cliente")+" · "+o.quantity+" unidade(s)"),node("p","Status: "+labels[o.status]),node("p","Pagamento: "+formatDate(o.paid_at)+" | Entrega: "+formatDate(o.delivered_at)),node("p","Pedido: "+o.id));
   if(o.can_retry)card.append(button("Tentar entrega",async()=>{
    if(!await confirmInApp("Tentar entregar este pedido confirmado?"))return;
    const r=await api("/api/commerce/deliveries/retry",{store_id:id,order_id:o.id});
    await load();toast(r.delivery==="delivered"?"Entrega confirmada.":"Entrega ainda não confirmada.",r.delivery==="delivered");
   }));
   else if(o.status==="delivering")card.append(node("p","Confira a DM antes de qualquer intervenção. Reenvio bloqueado."));
   results.append(card);
  }
  if(!items.length)results.append(node("p","Nenhum pedido encontrado."));
 }
 async function load(){
  refresh.disabled=true;status.textContent="Consultando pedidos...";rows=[];results.replaceChildren();metrics.replaceChildren();
  try{
   const d=await api("/api/commerce/deliveries?store="+encodeURIComponent(id));if(!box.isConnected)return;
   rows=d.rows||[];
   for(const [label,value] of [["Aguardando",d.stats.pending],["Em análise / envio",d.stats.review],["Entregues",d.stats.delivered]]){
    const c=node("div",undefined,"control-stat");c.append(node("p",label),node("h2",String(value)));metrics.append(c);
   }
   status.textContent="Últimos 100 pedidos pagos · indicadores acumulados da loja.";render();
  }catch(e){status.textContent=e.message;}finally{refresh.disabled=false;}
 }
 filter.addEventListener("change",render);search.addEventListener("input",render);refresh.addEventListener("click",load);
 box.append(metrics,refresh,status,field("Status",filter),field("Pesquisar",search),results);main.append(box);load();
}

function renderRewards(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Rewards","Programa de fidelidade da loja. Pontos promocionais não sacáveis.");
 const status=node("p","Carregando...");status.setAttribute("role","status");
 const content=node("div");box.append(status,content);main.append(box);
 const post=(path,body)=>api("/api/commerce/rewards/"+path,{store_id:id,...body});
 async function load(){
  try{
   const d=await api("/api/commerce/rewards?store="+encodeURIComponent(id));if(!box.isConnected)return;
   content.replaceChildren();status.textContent="Dados atualizados.";
   const enabled=node("input");enabled.type="checkbox";enabled.checked=Boolean(d.settings?.enabled);
   const rate=input("Pontos por real","number");rate.value=d.settings?.points_per_real||1;rate.min="1";rate.max="100";
   const vip=input("Pontos acumulados para VIP","number");vip.value=d.settings?.vip_threshold||1000;vip.min="1";
   const role=input("ID do cargo VIP (opcional)");role.value=d.settings?.vip_role_id||"";
   content.append(node("h3","Configurações"),field("Cargo VIP sem permissões administrativas",role),field("Ativar fidelidade",enabled),field("Pontos por R$ 1",rate),field("Meta VIP",vip),button("Salvar",async()=>{await post("settings",{enabled:enabled.checked,points_per_real:Number(rate.value),vip_threshold:Number(vip.value),vip_role_id:role.value.trim()});await load();}));
   const name=input("Nome da recompensa"),cost=input("Custo em pontos","number");cost.min="1";
   const variant=select([["","Entrega manual"],...(d.variants||[]).map(v=>[v.id,v.name])]);
   content.append(button("Registrar comandos no Discord",async()=>{await post("commands",{});toast("Comandos registrados neste servidor.",true);}),node("h3","Recompensas"),field("Nome",name),field("Custo",cost),field("Produto para entrega automática",variant),button("Adicionar recompensa",async()=>{await post("catalog",{name:name.value,cost:Number(cost.value),variant_id:variant.value||null});await load();}));
   for(const r of d.catalog){const c=node("article",undefined,"control-item");c.append(node("h3",r.name),node("p",r.cost+" pontos · "+(r.active?"Ativa":"Inativa")),button(r.active?"Desativar":"Ativar",async()=>{await post("toggle",{reward_id:r.id,active:!r.active});await load();}));content.append(c);}
   content.append(node("h3","Ranking e níveis"));
   for(const r of d.ranking){const threshold=d.settings?.vip_threshold||1000;content.append(node("p",(r.username||"Cliente")+" · "+r.balance+" pontos disponíveis · "+(r.earned>=threshold?"VIP":r.earned>=Math.ceil(threshold/2)?"Prata":"Bronze")));}
   content.append(node("h3","Resgates"),node("p","Entregue a recompensa ao comprador antes de marcar como concluída."));
   for(const r of d.redemptions){const c=node("article",undefined,"control-item");c.append(node("h3",r.reward_name),node("p",(r.username||"Cliente")+" · "+r.cost+" pontos · "+(r.status==="fulfilled"?"Concluído":"Pendente")));if(r.delivery_state&&r.delivery_state!=="manual")c.append(node("p","Entrega automática: "+r.delivery_state));if(r.status==="pending"&&r.delivery_state==="manual")c.append(button("Marcar entregue",async()=>{if(await confirmInApp("Confirma que entregou a recompensa?")){await post("fulfill",{redemption_id:r.id});await load();}}));content.append(c);}
   content.append(node("h3","Histórico de pontos"));
   for(const r of d.history)content.append(node("p",(r.username||"Cliente")+" · "+(r.points>0?"+":"")+r.points+" · "+(r.kind==="purchase"?"Compra":"Resgate")+" · "+formatDate(r.created_at)));
  }catch(e){status.textContent="Rewards indisponível: "+e.message;}
 }
 load();
}

function renderCRM(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX CRM","Organize os clientes, acompanhe compras e identifique oportunidades.");
 const stats=node("div",undefined,"control-grid"),status=node("p","Carregando..."),list=node("div"),detail=node("div"),pager=node("div");
 status.setAttribute("role","status");
 const search=input("Nome, ID Discord ou tag"),segment=select([["all","Todos"],["new","Sem compras confirmadas"],["single","Uma compra"],["recurring","Recorrentes"],["recent","Compraram nos últimos 30 dias"],["inactive","Sem compra há mais de 30 dias"]]);
 let page=0,version=0,profileVersion=0;
 async function openProfile(customer){
  const seq=++profileVersion;
  detail.replaceChildren(node("p","Carregando perfil..."));
  try{
   const d=await api("/api/commerce/crm/profile?store="+encodeURIComponent(id)+"&customer="+encodeURIComponent(customer.id));if(!detail.isConnected||seq!==profileVersion)return;
   detail.replaceChildren();
   const c=node("article",undefined,"control-item");
   const tags=input("Tags separadas por vírgula");tags.value=JSON.parse(d.profile?.tags_json||"[]").join(", ");
   const notes=node("textarea");notes.className="control-input";notes.rows=4;notes.maxLength=2000;notes.value=d.profile?.notes||"";
   c.append(node("h3",d.customer.username||"Cliente"),node("p","Discord: "+d.customer.discord_id),node("p","Compras confirmadas: "+d.customer.purchases+" · Total: "+money(d.customer.spent_cents)),node("p","Última compra: "+(d.customer.last_paid?formatDate(d.customer.last_paid):"Nenhuma")),field("Tags comerciais",tags),field("Observações internas (não inclua dados sensíveis)",notes),button("Salvar perfil",async()=>{await api("/api/commerce/crm/profile",{store_id:id,customer_id:customer.id,tags:tags.value.split(",").map(x=>x.trim()).filter(Boolean),notes:notes.value});toast("Perfil salvo.",true);await load();}),button("Fechar perfil",()=>{profileVersion++;detail.replaceChildren();}));
   c.append(node("h3","Últimos 100 pedidos"));
   for(const o of d.orders)c.append(node("p",o.product_name+" · "+money(o.total_cents)+" · "+o.status+" · "+formatDate(o.created_at)));
   if(!d.orders.length)c.append(node("p","Nenhum pedido."));
   c.append(node("h3","Fidelidade"),node("p","Saldo: "+d.points.balance+" · Acumulados: "+d.points.earned+" · Nível: "+(d.level||"Desativado")));
   for(const [label,rows,format] of [
    ["Resgates",d.rewards,r=>r.reward_name+" · "+r.cost+" pontos · "+r.status+" · "+formatDate(r.created_at)],
    ["Cupons utilizados",d.coupons,r=>r.code+" · "+money(r.discount_cents)+" · "+(r.released_at?"Devolvido":r.status)+" · "+formatDate(r.created_at)],
    ["Tickets",d.tickets,r=>(r.subject||"Atendimento")+" · "+r.status+" · "+formatDate(r.created_at)]
   ]){c.append(node("h3",label+" (até 100)"));for(const r of rows)c.append(node("p",format(r)));if(!rows.length)c.append(node("p","Nenhum registro."));}
   detail.append(c);
  }catch(e){if(seq===profileVersion)detail.replaceChildren(node("p",e.message));}
 }
 async function load(){
  const seq=++version;status.textContent="Consultando clientes...";
  try{
   const d=await api("/api/commerce/crm?store="+encodeURIComponent(id)+"&q="+encodeURIComponent(search.value.trim())+"&segment="+encodeURIComponent(segment.value)+"&page="+page);
   if(seq!==version||!box.isConnected)return;
   stats.replaceChildren();list.replaceChildren();pager.replaceChildren();
   for(const [label,value] of [["Clientes",d.stats.customers],["Recorrentes",d.stats.recurring],["Inativos",d.stats.inactive],["Receita bruta confirmada",money(d.stats.revenue_cents)]]){const c=node("div",undefined,"control-stat");c.append(node("p",label),node("h2",String(value)));stats.append(c);}
   status.textContent=d.total+" clientes encontrados.";
   for(const r of d.rows){const c=node("article",undefined,"control-item");c.append(node("h3",r.username||"Cliente"),node("p",r.purchases+" compras · "+money(r.spent_cents)),node("p",JSON.parse(r.tags_json||"[]").join(" · ")||"Sem tags"),button("Abrir perfil",()=>openProfile(r)));list.append(c);}
   if(!d.rows.length)list.append(node("p","Nenhum cliente encontrado."));
   if(page>0)pager.append(button("Anterior",()=>{page--;return load();}));
   if((page+1)*50<d.total)pager.append(button("Próxima",()=>{page++;return load();}));
  }catch(e){if(seq===version)status.textContent=e.message;}
 }
 const refresh=()=>{page=0;profileVersion++;detail.replaceChildren();return load();};
 segment.addEventListener("change",refresh);search.addEventListener("change",refresh);
 box.append(stats,field("Buscar clientes",search),field("Segmento",segment),button("Pesquisar",refresh),button("Exportar clientes filtrados (CSV)",async()=>{const res=await fetch("/api/commerce/crm/export?store="+encodeURIComponent(id)+"&q="+encodeURIComponent(search.value.trim())+"&segment="+encodeURIComponent(segment.value),{credentials:"same-origin",cache:"no-store"});if(!res.ok){const e=await res.json();throw Error(e.error||"Exportação indisponível.");}const url=URL.createObjectURL(await res.blob());const a=node("a");a.href=url;a.download="zynox-clientes.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}),status,detail,list,pager);main.append(box);load();
}

function renderProductLicenses(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX License","Licenças dos seus produtos digitais. Não alteram as assinaturas da ZYNOX.");
 const label=input("Nome do produto"),qty=input("Quantidade","number"),days=input("Dias","number"),limit=input("Limite de dispositivos","number"),life=node("input");life.type="checkbox";qty.value="1";days.value="30";limit.value="1";
 const output=node("textarea");output.readOnly=true;output.rows=5;output.hidden=true;
 const status=node("p",""),list=node("div"),pager=node("div"),search=input("Nome ou final da key");let page=0;
 const credential=node("textarea");credential.readOnly=true;credential.hidden=true;
 const security=node("div");
 async function loadSecurity(){try{const d=await get("/security?store="+encodeURIComponent(id));security.replaceChildren(node("h3","Segurança — últimas 24 horas"),node("p",d.stats.attempts+" validações processadas · "+d.stats.denied+" recusadas"));for(const r of d.reasons)security.append(node("p",({key_invalid_or_inactive:"Key inválida ou inativa",account_mismatch_or_inactive:"Conta divergente ou licença inativa",device_limit:"Limite de dispositivos",not_delivered:"Ainda não entregue"}[r.reason]||r.reason)+": "+r.total));security.append(node("h3","Vencem nos próximos 7 dias"));for(const r of d.upcoming)security.append(node("p",r.label+" · ••••"+r.key_hint+" · "+formatDate(r.expires_at)));if(!d.upcoming.length)security.append(node("p","Nenhuma licença a vencer."));}catch(e){security.replaceChildren(node("p",e.message));}}
 const variant=select([["","Sem estoque (manual)"]]),importKeys=node("textarea");importKeys.rows=4;importKeys.placeholder="Uma key por linha";
 const post=(path,body)=>api("/api/commerce/product-licenses/"+path,{store_id:id,...body});
 const get=(path="")=>api("/api/commerce/product-licenses"+path);
 async function load(){try{
 const d=await get("?store="+encodeURIComponent(id)+"&q="+encodeURIComponent(search.value)+"&page="+page);if(!box.isConnected)return;
 const selected=variant.value;variant.replaceChildren(new Option("Sem estoque (manual)",""),...d.variants.map(v=>new Option(v.name,v.id)));variant.value=d.variants.some(v=>v.id===selected)?selected:"";
 list.replaceChildren();pager.replaceChildren();status.textContent=d.total+" licenças.";
 for(const r of d.rows){const c=node("article",undefined,"control-item");const expired=r.expires_at&&Date.parse(r.expires_at.replace(" ","T")+(r.expires_at.includes("T")?"":"Z"))<=Date.now();
 c.append(node("h3",r.label+" · ••••"+r.key_hint),node("p",r.status+(expired?" · vencida":"")+" · "+(r.expires_at||"Vitalícia")),node("p",r.devices+"/"+r.device_limit+" dispositivos · "+(r.account_bound?"Conta vinculada":"Aguardando primeira ativação")),node("p",r.stock_status?"Estoque: "+r.stock_status:"Entrega manual"));
 const action=async(a,extra={})=>{await post("manage",{id:r.id,action:a,...extra});await load();};
 if(r.status!=="revoked"){
 const edit=input("Nome");edit.value=r.label;const cap=input("Limite","number");cap.value=r.device_limit;
 c.append(field("Nome",edit),field("Limite",cap),button("Salvar edição",()=>action("edit",{label:edit.value,device_limit:Number(cap.value)})),button(r.status==="suspended"?"Reativar":"Suspender",()=>action(r.status==="suspended"?"resume":"suspend")),button("Resetar dispositivos",async()=>{if(await confirmInApp("Liberar todos os dispositivos desta licença?"))await action("reset");}),button("Revogar permanentemente",async()=>{if(await confirmInApp("Revogar esta licença para sempre?"))await action("revoke");},true));
 if(r.expires_at){const extension=input("Dias adicionais","number");extension.value="30";c.append(field("Renovar por dias",extension),button("Renovar",()=>action("renew",{days:Number(extension.value)})));}
 }
 const history=node("div");c.append(button("Histórico",async()=>{const d=await get("/events?store="+encodeURIComponent(id)+"&id="+encodeURIComponent(r.id));history.replaceChildren(...d.events.map(e=>node("p",e.action+" · "+formatDate(e.created_at))));}),history);list.append(c);}
 if(page>0)pager.append(button("Anterior",()=>{page--;return load();}));if((page+1)*50<d.total)pager.append(button("Próxima",()=>{page++;return load();}));
 }catch(e){status.textContent=e.message;}}
 box.append(field("Produto",label),field("Quantidade (1–50)",qty),field("Vitalícia",life),field("Validade em dias",days),field("Dispositivos (1–20)",limit),field("Variação para entrega automática (somente vitalícias)",variant),button("Gerar keys",async()=>{const d=await post("create",{label:label.value,quantity:Number(qty.value),days:Number(days.value),device_limit:Number(limit.value),lifetime:life.checked,variant_id:variant.value});output.hidden=!d.keys.length;output.value=d.keys.join("\n");toast(d.quantity+" keys criadas.",true);await load();}),field("Importar keys existentes (até 25)",importKeys),button("Importar",async()=>{const d=await post("import",{label:label.value,days:Number(days.value),device_limit:Number(limit.value),lifetime:life.checked,variant_id:variant.value,keys:importKeys.value.split(/\r?\n/).map(k=>k.trim()).filter(Boolean)});importKeys.value="";toast(d.quantity+" keys importadas.",true);await load();}),node("p","Copie as keys geradas agora. Não serão exibidas novamente."),output,button("Copiar keys geradas",async()=>{if(!output.value)throw Error("Gere as keys primeiro.");await navigator.clipboard.writeText(output.value);toast("Keys copiadas.",true);}),node("h3","API de validação"),node("p","POST /api/v1/licenses/validate — JSON: key, account_id e device_id. A primeira conta fica vinculada permanentemente; reset de dispositivos não troca a conta. O seu servidor deve enviar o ID autenticado da conta e Authorization: Bearer com a credencial abaixo. Nunca coloque a credencial no aplicativo do cliente."),button("Gerar / substituir credencial de API",async()=>{if(!await confirmInApp("Gerar credencial? A anterior deixará de funcionar."))return;const d=await post("credential",{confirm:true});credential.hidden=false;credential.value=d.token;}),credential,button("Copiar credencial",async()=>{if(!credential.value)throw Error("Gere a credencial primeiro.");await navigator.clipboard.writeText(credential.value);toast("Credencial copiada.",true);}),field("Buscar",search),button("Pesquisar",()=>{page=0;return load();}),button("Exportar inventário CSV (sem keys completas)",async()=>{const r=await fetch("/api/commerce/product-licenses/export?store="+encodeURIComponent(id)+"&q="+encodeURIComponent(search.value),{cache:"no-store"});if(!r.ok)throw Error("Exportação indisponível.");const url=URL.createObjectURL(await r.blob()),a=node("a");a.href=url;a.download="zynox-licenses.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}),button("Atualizar segurança",loadSecurity),security,status,list,pager);main.append(box);load();loadSecurity();
}

function renderWhiteLabel(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX White Label","Personalize a identidade da sua loja e mensagens.");
 const fields={display_name:input("Nome comercial"),accent:input("Cor","color"),footer:input("Rodapé"),banner_url:input("https://...","url"),delivery_message:input("Mensagem de confirmação"),sale_title:input("Título de venda")};
 fields.accent.value="#C084FC";const preview=node("article",undefined,"control-item"),status=node("p","Carregando...");
 function draw(){preview.replaceChildren(node("h3",fields.sale_title.value||"Nova venda confirmada!"),node("p",fields.display_name.value||ZYNOX.store.name),node("p",fields.delivery_message.value||"Pagamento confirmado!"),node("p","Produto: exemplo · Sua key: ••••"),node("p",fields.footer.value));preview.style.borderLeft="4px solid "+fields.accent.value;}
 for(const el of Object.values(fields))el.addEventListener("input",draw);
 const labels={display_name:"Nome comercial",accent:"Cor principal",footer:"Rodapé das mensagens",banner_url:"Banner HTTPS",delivery_message:"Mensagem de entrega",sale_title:"Título de anúncio de venda"};
 for(const [key,el] of Object.entries(fields))box.append(field(labels[key],el));
 box.append(node("h3","Prévia"),preview,button("Salvar identidade",async()=>{await api("/api/commerce/branding",{store_id:id,...Object.fromEntries(Object.entries(fields).map(([k,e])=>[k,e.value]))});status.textContent="Identidade salva.";toast("Identidade atualizada.",true);}),button("Personalizar perfil do bot",()=>navigate("bot")),status);main.append(box);draw();
 api("/api/commerce/branding?store="+encodeURIComponent(id)).then(d=>{if(d.branding)for(const [k,e] of Object.entries(fields))e.value=d.branding[k]|| (k==="accent"?"#C084FC":"");status.textContent="Personalização de identidade.";draw();}).catch(e=>status.textContent=e.message);
}

function renderStaff(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Staff","Convide funcionários pelo ID Discord e defina o acesso à loja.");
 const status=node("p","Carregando..."),list=node("div"),history=node("div"),form=node("div");
 const labels={"sales.read":"Consultar vendas","inventory.read":"Consultar estoque","tickets.read":"Consultar tickets","crm.read":"Consultar CRM","crm.edit":"Editar tags e observações do CRM","licenses.read":"Consultar licenças (sem keys)","marketing.read":"Consultar cupons"};
 const post=b=>api("/api/staff/manage",{store_id:id,...b});
 let config;
 function editor(member){
 const target=input("ID Discord"),role=input("Nome do cargo"),dep=select(config.departments.map(x=>[x,x]));
 target.value=member?.discord_id||"";target.disabled=!!member;role.value=member?.role_name||"";dep.value=member?.department||config.departments[0];
 const checks=config.permissions.map(p=>{const c=node("input");c.type="checkbox";c.checked=!!member?.permissions.includes(p);return [p,c];});
 const wrap=node("div");wrap.append(field("ID Discord",target),field("Cargo",role),field("Departamento",dep),...checks.map(([p,c])=>field(labels[p],c)),button(member?"Salvar permissões":"Enviar convite",async()=>{await post({action:member?"edit":"invite",discord_id:target.value.trim(),role_name:role.value,department:dep.value,permissions:checks.filter(([p,c])=>c.checked).map(([p])=>p)});toast(member?"Permissões atualizadas.":"Convite criado. Envie o endereço /staff ao funcionário.",true);await load();}));return wrap;
 }
 async function load(){try{
 config=await api("/api/staff/manage?store="+encodeURIComponent(id));if(!box.isConnected)return;
 form.replaceChildren(editor());list.replaceChildren();history.replaceChildren();status.textContent=config.members.length+" funcionários e convites registrados.";
 for(const m of config.members){const c=node("article",undefined,"control-item");c.append(node("h3",m.role_name+" · "+m.status),node("p",m.discord_id+" · "+m.department),node("p",m.permissions.map(p=>labels[p]).join(" · ")||"Sem permissões"));if(m.status!=="removed"){const edit=node("div");c.append(button("Editar",()=>{edit.replaceChildren(editor(m));}),edit);if(["active","suspended"].includes(m.status))c.append(button(m.status==="active"?"Suspender":"Reativar",async()=>{await post({action:m.status==="active"?"suspend":"resume",discord_id:m.discord_id});await load();}));c.append(button("Remover",async()=>{if(await confirmInApp("Remover acesso à loja?")){await post({action:"remove",discord_id:m.discord_id});await load();}},true));}list.append(c);}
 for(const a of config.history)history.append(node("p",a.username+" · "+a.action+" · "+formatDate(a.created_at)));
 }catch(e){status.textContent=e.message;}}
 const link=node("a","Abrir painel do funcionário");link.href="/staff";box.append(link,node("p","O convite expira em 7 dias. O funcionário deve entrar com a conta Discord convidada."),form,status,list,node("h3","Auditoria (últimos 100 registros)"),history);main.append(box);load();
}

function renderStudio(main){
 const box=node("section",undefined,"zynox-chat-app");box.dataset.module="ai";
 const tutorial=node("section",undefined,"studio-tutorial");
 tutorial.append(node("h3","Como funciona"));
 const steps=node("ol");for(const step of ["Escreva normalmente no chat. A IA considera as últimas mensagens desta conversa.","Para criar imagens, toque em +, escolha o formato e a qualidade ou peça diretamente no chat. Alta qualidade usa FLUX.2 Dev; o modo rápido consome menos franquia.","Os pedidos de imagem retornam apenas a arte. Textos e ideias retornam texto.","As conversas e imagens são salvas automaticamente neste navegador, separadas por conta. Não sincronizam entre aparelhos. Não envie senhas, tokens, keys ou dados pessoais; as mensagens são processadas pela Cloudflare Workers AI."])steps.append(node("li",step));tutorial.append(steps);
 const examples=node("div",undefined,"studio-actions"),tabs=node("div",undefined,"studio-actions");
 const chat=node("div",undefined,"studio-chat");chat.setAttribute("aria-label","Conversa criativa");chat.setAttribute("role","log");
 const prompt=node("textarea",undefined,"control-input studio-prompt");prompt.rows=1;prompt.maxLength=2000;prompt.setAttribute("aria-label","Enviar uma mensagem");
 const status=node("p","Verificando disponibilidade...", "studio-status");status.setAttribute("role","status");
 let listening=false,speaking=false,autoVoice=false;
 const mic=node("button",undefined,"control-button studio-voice-button");mic.type="button";mic.title="Ditar mensagem";mic.setAttribute("aria-label","Ditar mensagem");mic.setAttribute("aria-pressed","false");
 const micSvg=document.createElementNS("http://www.w3.org/2000/svg","svg");micSvg.setAttribute("viewBox","0 0 24 24");micSvg.setAttribute("aria-hidden","true");const micPath=document.createElementNS("http://www.w3.org/2000/svg","path");micPath.setAttribute("d","M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5Zm-4 6v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8");micSvg.append(micPath);mic.append(micSvg);
 const voiceStop=node("button","Parar áudio","control-button studio-voice-stop");voiceStop.type="button";voiceStop.hidden=true;
 const voice=globalThis.ZynoxChatVoice.create(window,{listening:value=>{listening=value;mic.setAttribute("aria-pressed",String(value));mic.setAttribute("aria-label",value?"Finalizar ditado":"Ditar mensagem");if(value)status.textContent="Ouvindo... toque no microfone para finalizar.";else if(!busy)status.textContent="Confira o texto antes de enviar.";if(box.isConnected)syncComposer();},preview:text=>{if(listening&&text)status.textContent="Ouvindo: "+text.slice(0,120);},transcript:text=>{if(!box.isConnected)return;const prefix=prompt.value.trim();prompt.value=[prefix,text].filter(Boolean).join(" ").slice(0,2000);resizePrompt();status.textContent="Ditado concluído. Revise e envie.";},speaking:value=>{speaking=value;voiceStop.hidden=!value;},error:message=>{status.textContent=message;}});
 mic.disabled=!voice.supported.input;mic.hidden=!voice.supported.input;mic.addEventListener("click",()=>{if(listening){voice.stopListening();return;}if(!busy&&!checking&&!loadingHistory&&!attachmentLoading&&!pdfLoading)voice.startListening();});voiceStop.addEventListener("click",()=>voice.stopSpeaking());
 let agentMode=null;const agentChip=button("Agent ×",()=>setAgent(null));agentChip.classList.add("studio-search-chip");agentChip.hidden=true;
 function setAgent(value){agentMode=value;agentChip.hidden=!value;if(value){setStore(null);setFile(null);setPDF(null);setSearch(false);clearAttachment();choose("ideas");agentChip.textContent="Agent · "+({product:"Produto",coupon:"Cupom",marketing:"Anúncio"})[value.kind]+" ×";status.textContent="Descreva a proposta. Nenhuma alteração será feita sem sua confirmação.";}else agentChip.textContent="Agent ×";}
 let storeMode=null;const storeChip=button("Loja ×",()=>setStore(null));storeChip.classList.add("studio-search-chip");storeChip.hidden=true;
 function setStore(id){storeMode=id;storeChip.hidden=!id;if(id){setAgent(null);setFile(null);setPDF(null);setSearch(false);clearAttachment();choose("ideas");storeChip.textContent="Analisar loja · "+(ZYNOX.store?.id===id?ZYNOX.store.name:"Loja anterior")+" ×";status.textContent="Consulta somente leitura dos últimos 30 dias e estoque atual. Indicadores e nomes de produtos serão enviados à Cloudflare AI.";}else storeChip.textContent="Loja ×";}
 let fileFormat=null;const fileChip=button("Arquivo ×",()=>setFile(null));fileChip.classList.add("studio-search-chip");fileChip.hidden=true;
 function setFile(value){fileFormat=value;fileChip.hidden=!value;fileChip.textContent=value?"Criar "+value.toUpperCase()+" ×":"Arquivo ×";if(value){setAgent(null);setStore(null);setSearch(false);setPDF(null);clearAttachment();choose("ideas");status.textContent="Descreva o conteúdo do arquivo desejado." ;}}
 let searchActive=false,searchProvider="Wikipédia";const searchChip=button("Pesquisar · Wikipédia ×",()=>setSearch(false));searchChip.classList.add("studio-search-chip");searchChip.hidden=true;
 let activePDF=null,pdfLoading=false;const pdfFile=node("input");pdfFile.type="file";pdfFile.accept="application/pdf,.pdf";pdfFile.hidden=true;const pdfChip=button("PDF ×",()=>setPDF(null));pdfChip.classList.add("studio-search-chip");pdfChip.hidden=true;
 function setPDF(doc){activePDF=doc;pdfChip.hidden=!doc;if(doc){setAgent(null);setStore(null);setFile(null);setSearch(false);clearAttachment();choose("ideas");pdfChip.textContent="PDF · "+doc.name+" · "+doc.pages.length+"/"+doc.totalPages+" pág. ×";status.textContent=(doc.truncated?"Leitura parcial. ":"")+(doc.scanned?"Há páginas sem texto. ":"")+"Faça perguntas sobre o PDF. O texto será enviado à IA.";}else{pdfChip.textContent="PDF ×";}}
 pdfFile.addEventListener("change",async()=>{const file=pdfFile.files?.[0];pdfFile.value="";if(!file||busy||loadingHistory||attachmentLoading||pdfLoading)return;pdfLoading=true;syncComposer();status.textContent="Lendo PDF neste aparelho...";try{const doc=await globalThis.ZynoxChatPDF.extract(file);if(box.isConnected)setPDF(doc);}catch(e){if(box.isConnected)status.textContent=e.message||"Não foi possível ler o PDF.";}finally{pdfLoading=false;if(box.isConnected)syncComposer();}});
 function setSearch(active){searchActive=active;searchChip.hidden=!active;searchChip.textContent="Pesquisar · "+searchProvider+" ×";if(active){setAgent(null);setStore(null);setFile(null);setPDF(null);choose("ideas");status.textContent="A pergunta será enviada ao serviço de pesquisa. Não inclua dados pessoais ou segredos.";}}
 const format=node("select",undefined,"control-input");for(const [value,label] of [["avatar","Avatar / Logo — quadrado"],["banner","Banner — horizontal 5:2"],["portrait","Poster — vertical 9:16"],["square","Post — quadrado"],["image","Imagem livre"]])format.append(new Option(label,value));
 const formatField=field("Formato da imagem",format);
 const quality=node("select",undefined,"control-input");quality.append(new Option("Alta qualidade · FLUX.2 Dev","quality"),new Option("Rápido · FLUX.1 Schnell","fast"));const qualityField=field("Qualidade da imagem",quality);
 let attachment=null,attachmentMode="ideas",attachmentLoading=false,attachmentEpoch=0;let mode="ideas",available=false,busy=false,checking=false,loadingHistory=true,thread=crypto.randomUUID(),title="",saveFailed=false;const history=[],records=[];let replayDraft=null;
 function syncComposer(){prompt.disabled=busy||loadingHistory;send.disabled=busy||checking||loadingHistory||attachmentLoading||pdfLoading||listening;mic.disabled=!voice.supported.input||(!listening&&(busy||checking||loadingHistory||attachmentLoading||pdfLoading));send.textContent=busy?"…":"↑";send.setAttribute("aria-label",busy?"Gerando resposta":"Enviar mensagem");for(const b of chat.querySelectorAll("[data-chat-replay]"))b.disabled=busy||checking||loadingHistory||attachmentLoading||pdfLoading;}
 const quota=node("p","","studio-status"),gallery=node("section",undefined,"studio-gallery"),account=ZYNOX.user?.id;
 const objects=new Set(),chatObjects=new Set();
 const historySelect=node("select",undefined,"control-input"),historyStatus=node("p","Carregando histórico...","studio-status");historySelect.setAttribute("aria-label","Histórico de conversas");
 const storage=window.ZynoxChatHistory,memoryStore=globalThis.ZynoxChatMemory;
 const memoryPanel=node("div",undefined,"studio-memory-panel"),memoryStateLabel=node("p",undefined,"studio-status"),memoryItems=node("div",undefined,"studio-memory-items"),memoryInput=node("textarea",undefined,"control-input"),memoryToggle=node("input");memoryInput.rows=2;memoryInput.maxLength=240;memoryInput.placeholder="Ex.: Prefiro respostas curtas.";memoryInput.setAttribute("aria-label","Nova preferência");memoryToggle.type="checkbox";
 let memory={enabled:false,items:[]},memoryError="";try{memory=memoryStore.read(account);}catch{memoryError="Armazenamento de memória indisponível.";}let memoryEditing=-1;
 function saveMemory(next){try{memory=memoryStore.write(account,next);memoryError="";renderMemory();return true;}catch(e){memoryError=e.message||"Não foi possível salvar a memória.";renderMemory();return false;}}
 function renderMemory(){memoryToggle.checked=memory.enabled;memoryStateLabel.textContent=memoryError||(memory.enabled?memory.items.length+" de 10 preferências · ativa":"Desativada: nenhuma preferência será enviada à IA.");memoryItems.replaceChildren();memory.items.forEach((value,i)=>{const row=node("div",undefined,"studio-memory-item");row.append(node("p",value),button("Editar",()=>{memoryEditing=i;memoryInput.value=value;memoryInput.focus();memorySave.textContent="Salvar edição";}),button("Apagar",()=>{if(saveMemory({...memory,items:memory.items.filter((_,j)=>i!==j)})){memoryEditing=-1;memoryInput.value="";memorySave.textContent="Adicionar";}},true));memoryItems.append(row);});}
 const memorySave=button("Adicionar",()=>{try{if(saveMemory(memoryStore.add(memory,memoryInput.value,memoryEditing))){memoryEditing=-1;memoryInput.value="";memorySave.textContent="Adicionar";}}catch(e){memoryError=e.message;renderMemory();}});
 memoryToggle.addEventListener("change",()=>saveMemory({...memory,enabled:memoryToggle.checked}));
 memoryPanel.append(field("Usar memória personalizada",memoryToggle),node("small","Somente nesta conta e navegador. Não salve senhas, dados pessoais, tokens ou informações sensíveis. Preferências ativas são enviadas à Cloudflare em conversas de texto. Apagar a memória não apaga mensagens anteriores."),memoryStateLabel,memoryItems,memoryInput,memorySave,button("Cancelar edição",()=>{memoryEditing=-1;memoryInput.value="";memorySave.textContent="Adicionar";}),button("Apagar toda a memória",async()=>{if(await confirmInApp("Apagar todas as preferências lembradas? O histórico das conversas não será alterado.")){if(saveMemory({enabled:false,items:[]})){memoryEditing=-1;memoryInput.value="";memorySave.textContent="Adicionar";}}},true));renderMemory();
 const viewport=window.visualViewport;
 let viewportFrame=0,viewportTimers=[],restingHeight=0,restingWidth=0;
 function fitViewport(){
  if(!box.isConnected)return;
  const height=viewport?.height||window.innerHeight,width=viewport?.width||window.innerWidth;
  if(Math.abs(restingWidth-width)>40){restingWidth=width;restingHeight=height;}
  const focused=document.activeElement===prompt,mobile=window.matchMedia("(max-width:999px)").matches;
  if(!focused)restingHeight=Math.max(restingHeight,height);
  const keyboard=mobile&&(focused||restingHeight-height>140||window.innerHeight-height>140);
  const body=document.body;
  body.classList.toggle("zynox-chat-keyboard",keyboard);
  body.style.setProperty("--zynox-chat-height",Math.round(height)+"px");
  body.style.setProperty("--zynox-chat-top",Math.max(0,Math.round(viewport?.offsetTop||0))+"px");
  // Safari may pan the page when focusing a textarea before the keyboard finishes.
  // Keep document scrolling locked; the conversation itself remains scrollable.
  if(window.scrollY||window.scrollX)window.scrollTo(0,0);
 }
 function scheduleViewport(){if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;fitViewport();});}
 function settleViewport(){
  fitViewport();scheduleViewport();
  for(const t of viewportTimers)clearTimeout(t);
  viewportTimers=[60,140,260,420,650].map(delay=>setTimeout(scheduleViewport,delay));
 }
 function resizePrompt(){prompt.style.height="auto";prompt.style.height=Math.min(120,Math.max(40,prompt.scrollHeight))+"px";}
 const observer=new MutationObserver(()=>{if(!box.isConnected){
  voice.dispose();
  for(const u of objects)URL.revokeObjectURL(u);
  viewport?.removeEventListener("resize",scheduleViewport);viewport?.removeEventListener("scroll",scheduleViewport);
  window.removeEventListener("resize",settleViewport);window.removeEventListener("scroll",scheduleViewport);
  cancelAnimationFrame(viewportFrame);for(const t of viewportTimers)clearTimeout(t);
  if(!main.querySelector(".zynox-chat-app")){document.body.style.removeProperty("--zynox-chat-height");document.body.style.removeProperty("--zynox-chat-top");document.body.classList.remove("zynox-chat-keyboard");}
  observer.disconnect();
 }});observer.observe(main,{childList:true,subtree:true});
 viewport?.addEventListener("resize",scheduleViewport);viewport?.addEventListener("scroll",scheduleViewport);
 window.addEventListener("resize",settleViewport);window.addEventListener("scroll",scheduleViewport,{passive:true});
 prompt.addEventListener("focus",()=>{settleViewport();});prompt.addEventListener("blur",settleViewport);
 prompt.addEventListener("input",()=>{resizePrompt();scheduleViewport();});
 const fileInput=node("input");fileInput.type="file";fileInput.accept="image/jpeg,image/png,image/webp,image/heic,image/heif";fileInput.hidden=true;
 const attachmentPreview=node("div",undefined,"zynox-attachment");attachmentPreview.hidden=true;
 const attachmentLabel=node("small"),attachmentImg=node("img"),attachmentRemove=button("Remover",()=>clearAttachment());attachmentImg.alt="Imagem anexada";attachmentPreview.append(attachmentImg,attachmentLabel,attachmentRemove);
 let previewUrl="";
 function clearAttachment(){attachmentEpoch++;attachmentLoading=false;attachment=null;fileInput.value="";attachmentPreview.hidden=true;if(previewUrl){URL.revokeObjectURL(previewUrl);objects.delete(previewUrl);previewUrl="";}attachmentImg.removeAttribute("src");}
 function setAttachment(blob,kind){setAgent(null);setStore(null);setFile(null);setPDF(null);setSearch(false);clearAttachment();attachment=blob;attachmentMode=kind;previewUrl=objectUrl(blob);attachmentImg.src=previewUrl;attachmentLabel.textContent=kind==="image"?"Editar imagem · alta qualidade":"Analisar imagem";attachmentPreview.hidden=false;choose(kind);resizePrompt();syncComposer();}
 async function prepareAttachment(file,kind){if(busy||loadingHistory||attachmentLoading)return;if(!file||file.size>15*1024*1024){status.textContent="Selecione uma imagem de até 15 MB.";return;}const epoch=++attachmentEpoch;attachmentLoading=true;syncComposer();try{const bitmap=await createImageBitmap(file);try{const factor=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Imagem inválida.")),"image/jpeg",0.9));if(blob.size>2*1024*1024)throw Error("Imagem muito grande.");if(epoch===attachmentEpoch&&box.isConnected){setAttachment(blob,kind);status.textContent=kind==="image"?"Descreva a alteração desejada.":"Faça uma pergunta sobre a foto.";}}finally{bitmap.close();}}catch(e){if(epoch===attachmentEpoch)status.textContent="Não foi possível abrir a imagem. Use JPG ou PNG.";}finally{if(epoch===attachmentEpoch)attachmentLoading=false;syncComposer();}}
 function asDataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("Não foi possível ler a imagem."));reader.readAsDataURL(blob);});}
 let pickMode="ideas";fileInput.addEventListener("change",()=>{const f=fileInput.files?.[0];fileInput.value="";if(f)prepareAttachment(f,pickMode);});
 function pickAttachment(kind){if(busy||loadingHistory||attachmentLoading)return;pickMode=kind;tools.open=false;fileInput.click();}
 function objectUrl(blob){const url=URL.createObjectURL(blob);objects.add(url);return url;}
 async function updateQuota(){checking=true;syncComposer();try{const d=await api("/api/chat/status");if(!box.isConnected)return;available=d.available;searchProvider=d.searchProvider||"Wikipédia";searchChip.textContent="Pesquisar · "+searchProvider+" ×";const fmt=n=>n===null?"Ilimitado":String(n);quota.textContent="Limite do plano: "+fmt(d.limits.images)+" imagens / "+fmt(d.limits.ideas)+" ideias. Disponível hoje: "+fmt(d.remaining.images)+" / "+fmt(d.remaining.ideas)+(d.global_cap_enabled?" · teto global ativo":"")+" (renovação 00:00 UTC).";if(!available)status.textContent="Workers AI indisponível. Confira AI e CHAT_RATE_LIMITER na Cloudflare.";return available;}catch(e){available=false;quota.textContent="Não foi possível consultar as cotas.";status.textContent=e.message;return false;}finally{checking=false;syncComposer();}}
 async function showGallery(){try{const rows=await window.ZynoxStudioGallery.list(account);if(!box.isConnected)return;for(const img of gallery.querySelectorAll("img")){URL.revokeObjectURL(img.src);objects.delete(img.src);}gallery.replaceChildren(node("h3","Minhas criações neste aparelho"),node("p","Somente itens guardados por você. Não sincroniza entre aparelhos; evite salvar em dispositivos compartilhados."),button("Limpar histórico",async()=>{if(await confirmInApp("Apagar todas as criações guardadas neste aparelho para sua conta?")){await window.ZynoxStudioGallery.clear(account);await showGallery();}}));for(const r of rows){const item=node("article",undefined,"studio-saved");if(r.blob){const url=objectUrl(r.blob),img=node("img");img.src=url;img.alt="Criação guardada";item.append(img);const a=node("a","Salvar imagem","control-button");a.href=url;a.download="zynox-studio."+ (r.blob.type==="image/png"?"png":"jpg");item.append(a,applyButton(r.blob));}else item.append(node("p",r.text));item.append(node("small",r.prompt),button("Reutilizar descrição",()=>{choose(r.mode);if(r.format)format.value=r.format;prompt.value=r.prompt;prompt.focus();}),button("Excluir",async()=>{await window.ZynoxStudioGallery.remove(account,r.id);await showGallery();},true));gallery.append(item);}}catch(e){gallery.replaceChildren(node("p","Histórico local indisponível."));}}

 function applyButton(blob){
  const wrap=node("div",undefined,"studio-apply");
  wrap.append(button("Aplicar na minha loja",async()=>{
   const data=await api("/api/studio/apply");if(!wrap.isConnected)return;
   const form=node("div",undefined,"studio-apply-form"),store=node("select",undefined,"control-input"),dest=node("select",undefined,"control-input"),product=node("select",undefined,"control-input"),info=node("p","");
   store.append(new Option("Escolha a loja",""),...data.stores.map(s=>new Option(s.name,s.id)));if(data.stores.some(s=>s.id===ZYNOX.store?.id))store.value=ZYNOX.store.id;
   for(const [k,label] of [["avatar","Foto do bot personalizado"],["bot_banner","Banner do bot personalizado"],["store_banner","Banner da loja"],["product","Imagem de produto"],["sale_banner","Imagem de anúncio de venda"]])dest.append(new Option(label,k));
   let ready=false,seq=0,config=null;
   async function refresh(){const ticket=++seq;ready=false;config=null;product.replaceChildren();if(!store.value){info.textContent="Selecione a loja.";return;}const d=await api("/api/studio/apply?store="+encodeURIComponent(store.value));if(ticket!==seq)return;config=d;ready=true;product.append(new Option("Escolha um produto",""),...d.products.map(p=>new Option(p.name,p.id)));info.textContent=d.media_available?"Destinos de loja disponíveis.":"R2 não configurado: apenas destinos de bot personalizado."; }
   store.addEventListener("change",()=>refresh().catch(e=>info.textContent=e.message));dest.addEventListener("change",()=>{product.hidden=dest.value!=="product";});product.hidden=true;
   form.append(field("Loja",store),field("Destino",dest),product,info,button("Confirmar aplicação",async()=>{
    if(!ready||!config)throw Error("Selecione uma loja.");const sid=store.value,target=dest.value,pid=product.value,selected=data.stores.find(s=>s.id===sid);
    if(["avatar","bot_banner"].includes(target)&&!selected?.custom_bot)throw Error("Conecte o bot personalizado primeiro.");
    if(!["avatar","bot_banner"].includes(target)&&!config.media_available)throw Error("Configure o armazenamento R2 primeiro.");
    if(target==="product"&&!pid)throw Error("Escolha um produto.");
    if(target==="sale_banner"&&!config.sale_configured)throw Error("Configure os anúncios de vendas primeiro.");
    if(!await confirmInApp("Substituir a imagem de "+dest.selectedOptions[0].textContent+" em "+selected.name+"? A imagem poderá ficar pública."))return;
    let artwork=blob;if(["avatar","bot_banner"].includes(target)){artwork=await formatImage(blob,target==="avatar"?"avatar":"banner");if(artwork.size>1048576){const bitmap=await createImageBitmap(artwork);try{const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext("2d").drawImage(bitmap,0,0);artwork=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Falha ao ajustar imagem.")),"image/jpeg",0.82));}finally{bitmap.close();}}}
    const query=new URLSearchParams({store:sid,target,product:pid,confirm:"yes"});
    const res=await fetch("/api/studio/apply?"+query,{method:"POST",headers:{"Content-Type":artwork.type},body:artwork});const d=await res.json();if(!res.ok)throw Error(d.error||"Não foi possível aplicar a imagem.");
    info.textContent=d.republish?"Imagem salva. Republique o anúncio no Discord para atualizar a arte.":"Imagem aplicada com sucesso.";toast("Imagem aplicada.",true);
   }),button("Fechar",()=>form.remove()));wrap.querySelector(".studio-apply-form")?.remove();wrap.append(form);await refresh();
  }));return wrap;
 }
 function renderProposal(item,r){
  const p=r.proposal,agent=globalThis.ZynoxChatAgent;if(!agent.validate(p,p.kind))return;
  const wrap=node("section",undefined,"studio-agent-card"),info=node("p","Proposta · "+p.storeName),state=node("small","Nenhuma alteração realizada."),key="zynox-agent-result:"+encodeURIComponent(account)+":"+r.id;
  const edit=(label,value,max,multi=false)=>{const el=node(multi?"textarea":"input",undefined,"control-input");el.value=String(value??"");el.maxLength=max;if(multi)el.rows=4;wrap.append(field(label,el));return el;};
  wrap.append(info);let a,b,c,channel,product,when;
  if(p.kind==="product"){a=edit("Nome",p.name,256);b=edit("Descrição",p.description,4096,true);c=edit("Preço em reais", (p.price_cents/100).toFixed(2),12);}
  else if(p.kind==="coupon"){a=edit("Código",p.code,32);b=edit("Desconto (%)",p.discount,3);c=edit("Limite total de usos",p.max_uses,7);wrap.append(node("small","O cupom ficará ativo após salvar, com limite de um uso por cliente."));}
  else{a=edit("Nome interno",p.name,80);b=edit("Título",p.title,256);c=edit("Mensagem",p.message,1600,true);}
  if(p.kind==="coupon"){product=node("select",undefined,"control-input");product.append(new Option("Escolha o produto",""));wrap.append(field("Aplicar a",product));}
  else{channel=node("select",undefined,"control-input");channel.append(new Option("Escolha o canal",""));wrap.append(field("Canal",channel));}
  if(p.kind==="marketing"){when=node("input",undefined,"control-input");when.type="datetime-local";const t=new Date(Date.now()+86400000);when.value=new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16);wrap.append(field("Horário sugerido (rascunho não publica)",when));}
  function savedState(){try{return localStorage.getItem(key);}catch{return "unavailable";}}
  const save=button(p.kind==="coupon"?"Revisar e ativar cupom":"Revisar e salvar rascunho",async()=>{
   if(ZYNOX.store?.id!==p.storeId){state.textContent="Selecione a loja original antes de confirmar.";return;}
   if(savedState()){state.textContent="Proposta já utilizada ou resultado incerto. Confira o módulo da loja.";return;}
   const proposal=p.kind==="product"?{kind:p.kind,name:a.value,description:b.value,price_cents:Math.round(Number(c.value.replace(",","."))*100)}:p.kind==="coupon"?{kind:p.kind,code:a.value,discount:Number(b.value),max_uses:Number(c.value)}:{kind:p.kind,name:a.value,title:b.value,message:c.value};
   let req;try{req=agent.request(proposal,p.storeId,{channel:channel?.value,productId:product?.value,when:when?.value});}catch(e){state.textContent=e.message;return;}
   const summary=p.kind==="coupon"?("Ativar cupom "+req.body.code+" com "+req.body.discount+"% de desconto, "+req.body.max_uses+" usos, para "+product.selectedOptions[0].textContent+"?"):p.kind==="product"?("Salvar produto "+req.body.name+" por R$ "+(req.body.variants[0].price_cents/100).toFixed(2)+" no canal "+channel.selectedOptions[0].textContent+", sem estoque e sem publicar?"):("Salvar rascunho "+req.body.title+" no canal "+channel.selectedOptions[0].textContent+", sem publicar?");
   if(!await confirmInApp("Loja: "+p.storeName+". "+summary))return;
   if(ZYNOX.store?.id!==p.storeId||savedState()){state.textContent="Confira a loja ou o estado da proposta.";return;}
   try{localStorage.setItem(key,"pending");}catch{state.textContent="Armazenamento indisponível; operação bloqueada.";return;}
   try{await api(req.path,req.body);localStorage.setItem(key,"saved");state.textContent=p.kind==="coupon"?"Cupom ativado.":"Rascunho salvo; nada publicado.";save.hidden=true;toast(state.textContent,true);}
   catch(e){state.textContent="Não foi possível confirmar o resultado: "+e.message+". Confira o módulo antes de criar outra proposta.";save.hidden=true;}
  });save.disabled=true;
  const load=button("Carregar opções da loja",async()=>{
   if(ZYNOX.store?.id!==p.storeId){state.textContent="Selecione a loja original em Servidores.";return;}
   if(savedState()){state.textContent="Proposta já utilizada ou resultado incerto. Confira o módulo.";return;}
   try{if(product){const data=await api("/api/commerce/products?store="+encodeURIComponent(p.storeId));product.replaceChildren(new Option("Escolha o produto",""),new Option("Todos os produtos","*"),...data.products.filter(x=>x.status==="active").map(x=>new Option(x.name,x.id)));}
   else{const data=await api("/api/store/channels?store="+encodeURIComponent(p.storeId));channel.replaceChildren(new Option("Escolha o canal",""),...(data.channels||[]).filter(x=>x.available).map(x=>new Option("#"+x.name,x.id)));}save.disabled=false;state.textContent="Revise todos os campos antes de confirmar.";}catch(e){state.textContent=e.message;}
  });
  wrap.append(load,save,state);if(savedState()){save.hidden=true;load.hidden=true;state.textContent=savedState()==="saved"?"Proposta já salva.":"Resultado incerto ou armazenamento indisponível; confira o módulo.";}item.append(wrap);
 }
 function renderSources(item,r){if(!Array.isArray(r.sources)||!r.sources.length)return;const section=node("section",undefined,"studio-search-sources");section.append(node("small","Fontes · "+(r.searchProvider||"Pesquisa")));const list=node("ol");for(const source of r.sources.slice(0,5)){try{const url=new URL(source.url);if(!["http:","https:"].includes(url.protocol)||url.username||url.password)continue;const li=node("li"),a=node("a",source.title);a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";li.append(a);list.append(li);}catch{}}section.append(list);item.append(section);}
 function messageActions(item,r){
  const actions=node("div",undefined,"studio-message-actions");
  if(typeof r.content==="string"&&r.role!=="error"){const copy=button("Copiar",async()=>{try{await navigator.clipboard.writeText(r.content);toast("Mensagem copiada.",true);}catch{status.textContent="Não foi possível copiar. Selecione o texto manualmente.";}});actions.append(copy);}
  if(r.role==="assistant"&&typeof r.content==="string"&&voice.supported.output){actions.append(button("Ouvir",()=>{if(listening)return;voice.speak(r.content);}));}
  const action=r.role==="user"?"edit":r.role==="assistant"?"regenerate":null;
  if(action){const b=button(action==="edit"?"Editar":"Regenerar",()=>replay(r.id,action));b.dataset.chatReplay=action;b.disabled=busy||checking||loadingHistory||attachmentLoading;actions.append(b);}
  if(actions.childNodes.length)item.append(actions);
 }
 async function replay(id,action){
  if(busy||checking||loadingHistory||attachmentLoading)return;
  const plan=globalThis.ZynoxChatReplay.plan(records,id,action);if(!plan){status.textContent="Pedido original não encontrado.";return;}
  if((prompt.value.trim()||attachment)&&!await confirmInApp("Substituir o rascunho atual?"))return;
  if(busy||checking||loadingHistory||attachmentLoading||!box.isConnected)return;
  loadingHistory=true;syncComposer();const newThread=crypto.randomUUID();
  try{await storage.fork(account,newThread,plan.prefix,"Versão · "+(title||plan.message).slice(0,55));}catch(e){status.textContent="Não foi possível criar uma versão: "+e.message;return;}finally{loadingHistory=false;syncComposer();}
  await openThread(newThread);if(!box.isConnected||thread!==newThread)return;
  replayDraft=plan;choose(plan.mode);setSearch(!!plan.search);if(plan.agentKind)setAgent({kind:plan.agentKind,storeId:plan.storeId});else if(plan.storeId)setStore(plan.storeId);if(plan.fileFormat)setFile(plan.fileFormat);if(plan.document)setPDF(plan.document);format.value=plan.format;quality.value=plan.quality;if(plan.attachment)setAttachment(plan.attachment,plan.mode);prompt.value=plan.message;resizePrompt();
  status.textContent=action==="edit"?"Edite e envie. A conversa original foi preservada.":"Gerando nova versão...";
  if(action==="regenerate")send.click();else prompt.focus();
 }
 function renderRecord(r){
  if(!box.isConnected)return;
  records.push(r);
  if(r.document){const item=addMessage("studio-user",r.content);const doc=r.document,info=node("div",undefined,"studio-pdf-record");info.append(node("strong","PDF · "+doc.name),node("small",doc.pages.length+"/"+doc.totalPages+" páginas lidas"+(doc.truncated?" · parcial":"")+(doc.scanned?" · "+doc.scanned+" sem texto":"")),button("Usar este PDF",()=>{if(!busy&&!loadingHistory&&!pdfLoading){setPDF(doc);prompt.focus();}}));item.prepend(info);messageActions(item,r);}
  else if(r.attachment){const item=addMessage("studio-user",r.content),img=node("img");const url=objectUrl(r.attachment);chatObjects.add(url);img.src=url;img.alt="Foto enviada";img.className="studio-art";item.prepend(img);messageActions(item,r);}
  else if(r.blob){const url=objectUrl(r.blob);chatObjects.add(url);const item=node("article",undefined,"studio-message studio-assistant"),img=node("img");img.src=url;img.alt="Imagem criada pela ZYNOX AI";img.className="studio-art";const download=node("a","Salvar imagem","control-button");download.href=url;download.download="zynox-ai-"+(r.format||"image")+"."+(r.blob.type==="image/png"?"png":"jpg");item.append(img,download,button("Editar imagem",()=>prepareAttachment(r.blob,"image")),applyButton(r.blob));messageActions(item,r);chat.append(item);}
  else if(r.role==="error"){const item=addMessage("studio-assistant",r.content);item.classList.add("studio-error");}
  else{const item=addMessage(r.role==="user"?"studio-user":"studio-assistant",r.content);renderSources(item,r);if(r.storeAnalytics)globalThis.ZynoxChatAnalytics.render(item,r.storeAnalytics);if(r.proposal)renderProposal(item,r);if(r.storeSource){const a=r.storeSource;item.append(node("small","Fonte: ZYNOX Analytics · "+a.name+" · "+a.from+" a "+a.to+" (UTC)"+(a.inventoryPartial?" · estoque parcial":"")));}if(r.file){const f=globalThis.ZynoxChatFiles.build(r.file),a=node("a","Baixar "+f.name,"control-button");const url=objectUrl(f.blob);chatObjects.add(url);a.href=url;a.download=f.name;item.append(a);}messageActions(item,r);}
  chat.scrollTop=chat.scrollHeight;
 }
 function clearView(){voice.dispose();setAgent(null);setStore(null);setFile(null);setPDF(null);setSearch(false);replayDraft=null;records.length=0;clearAttachment();for(const u of chatObjects){URL.revokeObjectURL(u);objects.delete(u);}chatObjects.clear();history.length=0;chat.replaceChildren();}
 async function refreshThreads(){const rows=await storage.list(account);if(!box.isConnected)return rows;historySelect.replaceChildren(new Option("Nova conversa",""),...rows.map(r=>new Option(r.title+" · "+new Date(r.updated).toLocaleDateString("pt-BR"),r.id)));historySelect.value=rows.some(r=>r.id===thread)?thread:"";return rows;}
 async function persist(id,record,conversationTitle){try{await storage.append(account,id,record,conversationTitle);if(box.isConnected){historyStatus.textContent=saveFailed?"Algumas mensagens não puderam ser salvas.":"Histórico salvo automaticamente neste aparelho.";await refreshThreads();}}catch(e){saveFailed=true;if(box.isConnected)historyStatus.textContent="Não foi possível salvar no aparelho: "+(e.message||"armazenamento indisponível");}}
 async function openThread(id){if(busy||loadingHistory||pdfLoading)return;loadingHistory=true;syncComposer();try{const rows=id?await storage.messages(account,id):[];if(!box.isConnected)return;clearView();thread=id||crypto.randomUUID();title=rows.find(r=>r.role==="user")?.content||"";for(const r of rows){renderRecord(r);if(r.blob)history.push({role:"assistant",content:"[Imagem gerada]"});else if(["user","assistant"].includes(r.role))history.push({role:r.role,content:r.content});}if(history.length>8)history.splice(0,history.length-8);prompt.value="";resizePrompt();choose("ideas");await refreshThreads();}catch(e){historyStatus.textContent="Histórico indisponível: "+e.message;}finally{loadingHistory=false;syncComposer();}}
 historySelect.addEventListener("change",()=>{if(busy||loadingHistory){historySelect.value=thread;return;}openThread(historySelect.value);});
 const historyBar=node("div",undefined,"studio-history-bar");
 historyBar.append(field("Histórico de conversas",historySelect),button("Nova conversa",()=>openThread("")),button("Excluir conversa",async()=>{if(busy||loadingHistory||!historySelect.value)return;if(!await confirmInApp("Excluir esta conversa e suas imagens deste aparelho?"))return;await storage.remove(account,thread);await openThread("");},true));

 const imageTab=button("Gerar imagem",()=>choose("image")),ideaTab=button("Conversar",()=>choose("ideas"));
 function choose(next){mode=next;imageTab.setAttribute("aria-pressed",String(mode==="image"));ideaTab.setAttribute("aria-pressed",String(mode==="ideas"));formatField.hidden=mode!=="image";qualityField.hidden=mode!=="image";prompt.placeholder=mode==="image"?"Descreva a imagem...":"Enviar uma mensagem";}
 tabs.append(ideaTab,imageTab);examples.append(button("Exemplo de logo",()=>{choose("image");format.value="avatar";prompt.value="Crie um logo minimalista de bot Discord com uma letra Z, roxo neon, preto e brilho discreto.";prompt.focus();}),button("Exemplo de banner",()=>{choose("image");format.value="banner";prompt.value="Crie um banner futurista para uma loja digital, preto e dourado, com iluminação cinematográfica e elementos centralizados.";prompt.focus();}),button("Exemplo de nomes",()=>{choose("ideas");prompt.value="Sugira 10 nomes curtos, modernos e memoráveis para um bot de vendas no Discord.";prompt.focus();}));
 function addMessage(who,value){const item=node("article",undefined,"studio-message "+who);if(who==="studio-assistant"){const content=node("div",undefined,"studio-rich-text");globalThis.ZynoxChatMarkdown.render(content,value);item.append(content);}else item.append(node("p",value));chat.append(item);chat.scrollTop=chat.scrollHeight;return item;}
 async function formatImage(blob,kind){
  if(kind==="image")return blob;
  const bitmap=await createImageBitmap(blob);
  try{const [w,h]=({avatar:[512,512],banner:[960,384],portrait:[576,1024],square:[1024,1024]})[kind],ratio=w/h;
   let sw=bitmap.width,sh=bitmap.height;if(sw/sh>ratio)sw=sh*ratio;else sh=sw/ratio;
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
   canvas.getContext("2d").drawImage(bitmap,(bitmap.width-sw)/2,(bitmap.height-sh)/2,sw,sh,0,0,w,h);
   return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Não foi possível formatar a imagem.")),"image/png"));
  }finally{bitmap.close();}
 }
 const send=button("Enviar",async()=>{
  if(busy||checking||loadingHistory||attachmentLoading||pdfLoading||listening)return;voice.stopSpeaking();const attached=attachment,pdf=activePDF,creating=fileFormat,agent=agentMode,consulting=agent?.storeId||storeMode,message=prompt.value.trim()||(!agent&&consulting?"Analise as vendas e o estoque da loja e sugira melhorias.":pdf?"Resuma o documento.":attached&&attachmentMode==="ideas"?"Descreva esta imagem.":""),draft=replayDraft,intent=globalThis.ZynoxChatIntent.route(message,history,mode,format.value),same=!!draft&&message===draft.message&&mode===draft.mode,kind=consulting?"ideas":creating?"ideas":pdf?"ideas":attached?attachmentMode:searchActive?"ideas":same?draft.mode:intent.mode,shape=attached?"image":same?draft.format:intent.format,profile=attached&&kind==="image"?"quality":quality.value,requestPrompt=consulting?message:creating?message:pdf?message:attached?message:searchActive?message:same&&draft.resolved?draft.resolved:intent.prompt,searching=searchActive&&!attached&&!pdf;if(!message){status.textContent="Descreva o que deseja criar.";prompt.focus();return;}if(searching&&message.length>400){status.textContent="Use uma pesquisa de até 400 caracteres.";return;}const remember=!consulting&&!creating&&!pdf&&!searching&&!attached&&!draft&&memoryStore.command(message);if(remember){if(!memory.enabled){status.textContent="Ative a memória nas opções da IA para guardar preferências.";return;}try{if(saveMemory(memoryStore.add(memory,remember))){prompt.value="";resizePrompt();status.textContent="Preferência lembrada. Consulte a memória nas opções da IA.";}}catch(e){status.textContent=e.message;}return;}if(!available&&!(await updateQuota()))return;
  busy=true;const started=performance.now(),currentThread=thread,created=Date.now();title=title||message;const currentTitle=title,userRecord={id:crypto.randomUUID(),role:"user",content:message,created,requestMode:kind,requestFormat:shape,requestQuality:profile,requestPrompt,requestSearch:searching,...(consulting?{requestStoreId:consulting}:{}),...(agent?{requestAgentKind:agent.kind}:{}),...(creating?{requestFileFormat:creating}:{}),...(pdf?{document:pdf}:{}),...(attached?{attachment:attached}:{})};replayDraft=null;syncComposer();renderRecord(userRecord);setAgent(null);setStore(null);setFile(null);setSearch(false);clearAttachment();prompt.value="";resizePrompt();status.textContent=agent?"Preparando proposta...":consulting?"Consultando indicadores da loja...":creating?"Criando arquivo "+creating.toUpperCase()+"...":pdf?"Analisando documento...":searching?"Pesquisando em "+searchProvider+"...":kind==="image"?(profile==="quality"?"Criando imagem em alta qualidade...":"Gerando imagem rápida..."):"ZYNOX AI está respondendo...";
  let live=null;
  try{
   await persist(currentThread,userRecord,currentTitle);
   const res=await fetch("/api/chat/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:kind,search:searching,stream:kind==="ideas"&&!searching&&!creating&&!consulting,...(consulting?{storeId:consulting}:{}),...(agent?{agentKind:agent.kind}:{}),...(creating?{fileFormat:creating}:{}),format:shape,quality:kind==="image"?profile:undefined,prompt:requestPrompt,...(pdf?{document:pdf}:{}),...(kind==="ideas"&&!pdf&&!consulting&&memory.enabled&&memory.items.length?{memory:memory.items}:{}),...(attached?{attachment:await asDataURL(attached)}:{}),history:(consulting?[]:history.slice(-6)).map(m=>({role:m.role,content:m.content.slice(0,1800)}))})});
   if(!res.ok){const error=await res.json();throw Error(error.error||"Geração indisponível.");}
   let record;
   if(kind==="image"){
    if(!res.headers.get("Content-Type")?.startsWith("image/"))throw Error("Resposta de imagem inválida.");
    const raw=await res.blob();const blob=res.headers.get("X-Zynox-Image-Quality")==="quality"?raw:await formatImage(raw,shape);
    record={id:crypto.randomUUID(),role:"assistant",blob,format:shape,quality:profile,created:Math.max(Date.now(),created+1)};history.push({role:"user",content:message},{role:"assistant",content:"[Imagem gerada]"});if(history.length>8)history.splice(0,history.length-8);
   }else{let answer,sources,provider,file,storeSource,proposal,storeAnalytics;if(res.headers.get("Content-Type")?.startsWith("application/x-ndjson")){answer=await globalThis.ZynoxChatStream.read(res,text=>{if(!box.isConnected)return;if(!live){live=addMessage("studio-assistant","");live.classList.add("studio-streaming");status.textContent="ZYNOX AI está escrevendo...";}const nearBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<100;globalThis.ZynoxChatMarkdown.render(live.querySelector(".studio-rich-text"),text);if(nearBottom)chat.scrollTop=chat.scrollHeight;});}else{const data=await res.json();if(data.type!=="ideas"||typeof data.text!=="string")throw Error("Resposta inesperada.");answer=data.text;proposal=data.proposal;if(agent&&(!proposal||proposal.storeId!==agent.storeId||!globalThis.ZynoxChatAgent.validate(proposal,agent.kind)))throw Error("Proposta inválida.");storeSource=data.storeSource;storeAnalytics=data.storeAnalytics;file=data.file;if(creating){if(!file||file.format!==creating)throw Error("Arquivo não retornado.");globalThis.ZynoxChatFiles.build(file);}sources=data.sources;provider=data.searchProvider;}record={id:crypto.randomUUID(),role:"assistant",content:answer,...(proposal?{proposal}:{}),...(storeSource?{storeSource}:{}),...(storeAnalytics?{storeAnalytics}:{}),...(file?{file}:{}),...(Array.isArray(sources)?{sources,searchProvider:provider}:{}),created:Math.max(Date.now(),created+1)};history.push({role:"user",content:message},{role:"assistant",content:answer});if(history.length>8)history.splice(0,history.length-8);}
   if(box.isConnected){if(live){globalThis.ZynoxChatMarkdown.render(live.querySelector(".studio-rich-text"),record.content);live.classList.remove("studio-streaming");records.push(record);messageActions(live,record);}else renderRecord(record);}
   await persist(currentThread,record,currentTitle);
   if(!box.isConnected)return;
   if(autoVoice&&kind==="ideas"&&record.content)voice.speak(record.content);
   if(kind==="image")choose("ideas");tools.open=false;chat.scrollTop=chat.scrollHeight;status.textContent="Resposta concluída em "+((performance.now()-started)/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+" s.";
  }catch(e){live?.remove();const errorRecord={id:crypto.randomUUID(),role:"error",content:e.message||"Não foi possível responder.",created:Math.max(Date.now(),created+1)};if(box.isConnected){status.textContent=errorRecord.content;if(agent)setAgent(agent);else if(consulting)setStore(consulting);if(creating)setFile(creating);if(searching)setSearch(true);if(attached)setAttachment(attached,kind);prompt.value=message;resizePrompt();renderRecord(errorRecord);}await persist(currentThread,errorRecord,currentTitle);}finally{busy=false;syncComposer();if(box.isConnected)await updateQuota();}
 });
 prompt.disabled=false;prompt.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();send.click();}});
 const top=node("header",undefined,"zynox-chat-header"),brand=node("div",undefined,"zynox-chat-title");brand.append(node("h1","ZYNOX AI"),node("small","Assistente inteligente"));
 const historyMenu=node("details",undefined,"zynox-chat-menu zynox-chat-history"),historySummary=node("summary","☰");historySummary.setAttribute("aria-label","Histórico de conversas");
 const historyPopup=node("div",undefined,"zynox-chat-popup");historyPopup.append(node("h3","Conversas"),historyBar,historyStatus);historyMenu.append(historySummary,historyPopup);
 const options=node("details",undefined,"zynox-chat-menu zynox-chat-options"),optionSummary=node("summary","•••");optionSummary.setAttribute("aria-label","Opções da IA");const optionPopup=node("div",undefined,"zynox-chat-popup");
 const oldGallery=node("details");oldGallery.append(node("summary","Criações salvas anteriormente"),gallery);
 const help=node("details");help.append(node("summary","Como funciona"),tutorial);
 const memoryMenu=node("details");memoryMenu.append(node("summary","Memória personalizada"),memoryPanel);
 const voiceOptions=node("details");const autoCheck=node("input");autoCheck.type="checkbox";autoCheck.disabled=!voice.supported.output;autoCheck.addEventListener("change",()=>{autoVoice=autoCheck.checked;if(!autoVoice)voice.stopSpeaking();});voiceOptions.append(node("summary","Voz e microfone"),field("Ler respostas automaticamente nesta sessão",autoCheck),node("small",voice.supported.input?"Ditado em português; o navegador pode enviar áudio ao serviço de reconhecimento de voz. Revise antes de enviar.":"O reconhecimento de voz não está disponível neste navegador. Use o ditado do teclado, se disponível."),node("small",voice.supported.output?"A leitura utiliza as vozes do navegador/dispositivo.":"Leitura em voz alta indisponível."));
 optionPopup.append(node("h3","Opções da IA"),quota,memoryMenu,voiceOptions,help,oldGallery,button("Verificar conexão",async()=>{if(!busy&&!checking&&await updateQuota()){status.textContent="Conexão disponível.";options.open=false;}}));options.append(optionSummary,optionPopup);top.append(historyMenu,brand,options);
 const tools=node("details",undefined,"zynox-chat-menu zynox-chat-tools"),plus=node("summary","+");plus.setAttribute("aria-label","Ferramentas de criação");const toolsPopup=node("div",undefined,"zynox-chat-popup"),fileSelect=node("select",undefined,"control-input");for(const f of globalThis.ZynoxChatFiles.formats)fileSelect.append(new Option(f.toUpperCase(),f));toolsPopup.append(field("Formato do arquivo",fileSelect),button("Criar arquivo",()=>{if(busy||checking||loadingHistory||attachmentLoading||pdfLoading||listening)return;setFile(fileSelect.value);tools.open=false;prompt.focus();}));const agentSelect=node("select",undefined,"control-input");for(const [k,v] of [["product","Produto"],["coupon","Cupom"],["marketing","Anúncio / promoção"]])agentSelect.append(new Option(v,k));toolsPopup.append(field("ZYNOX AI Agent",agentSelect),button("Preparar proposta",()=>{if(busy||checking||loadingHistory||attachmentLoading||pdfLoading||listening)return;if(!ZYNOX.store?.id){status.textContent="Selecione uma loja em Servidores.";return;}setAgent({kind:agentSelect.value,storeId:ZYNOX.store.id});tools.open=false;prompt.focus();}));toolsPopup.append(node("h3","Criar com IA"),button("AI Analytics · Analisar minha loja",()=>{if(busy||checking||loadingHistory||attachmentLoading||pdfLoading||listening)return;const st=ZYNOX.store;if(!st?.id){status.textContent="Selecione uma loja em Servidores primeiro.";return;}setStore(st.id);tools.open=false;prompt.focus();}),button("Analisar PDF",()=>{if(busy||loadingHistory||attachmentLoading||pdfLoading)return;tools.open=false;pdfFile.click();}),button("Pesquisar na internet",()=>{if(busy||loadingHistory)return;clearAttachment();setSearch(true);tools.open=false;prompt.focus();}),button("Analisar foto",()=>pickAttachment("ideas")),button("Editar foto",()=>pickAttachment("image")),tabs,formatField,qualityField,node("small","Alta qualidade utiliza mais da franquia gratuita; escolha Rápido para economizar."),examples);tools.append(plus,toolsPopup);
 for(const menu of [historyMenu,options,tools])menu.addEventListener("toggle",()=>{if(menu.open)for(const other of [historyMenu,options,tools])if(other!==menu)other.open=false;});
 historySelect.addEventListener("change",()=>{if(!busy)historyMenu.open=false;});historyBar.addEventListener("click",e=>{if(e.target.closest("button")?.textContent==="Nova conversa"&&!busy)historyMenu.open=false;});
 for(const item of examples.querySelectorAll("button"))item.addEventListener("click",()=>{tools.open=false;resizePrompt();});
 const composer=node("div",undefined,"studio-composer zynox-chat-composer");composer.append(tools,prompt,mic,send);send.classList.add("zynox-chat-send");
 const footer=node("footer",undefined,"zynox-chat-footer");footer.append(status,voiceStop,agentChip,storeChip,fileChip,searchChip,pdfChip,pdfFile,attachmentPreview,fileInput,composer);
 const conversation=node("section",undefined,"studio-conversation zynox-chat-screen");conversation.append(top,chat,footer);box.append(conversation);main.append(box);choose("ideas");syncComposer();settleViewport();resizePrompt();
 updateQuota().then(ok=>{if(box.isConnected&&ok)status.textContent="Como posso ajudar?";});showGallery();
 (async()=>{try{const rows=await refreshThreads();loadingHistory=false;if(rows.length)await openThread(rows[0].id);historyStatus.textContent="Histórico automático neste aparelho. Não sincroniza entre dispositivos.";}catch(e){historyStatus.textContent="Histórico indisponível: "+e.message;}finally{loadingHistory=false;syncComposer();}})();

}

async function controlStudioLimits(container){
 const data=await api("/api/control/studio-limits");
 const box=panel("Limites do ZYNOX Studio","Premium, dono e administradores têm gerações ilimitadas por conta. O teto global de emergência é opcional.");
 const labels={starter:"Starter",pro:"Pro",premium:"Premium",staff:"Dono e administradores",global:"Teto global de emergência"};
 const editors=[];
 for(const plan of ["starter","pro","premium","staff","global"]){
  const row=data.limits.find(r=>r.plan===plan)||{images:0,ideas:0,unlimited:0};
  const fixed=["premium","staff"].includes(plan),images=input("Imagens","number"),ideas=input("Ideias","number"),unlimited=node("input");unlimited.type="checkbox";unlimited.checked=fixed||!!row.unlimited;
  images.min="0";images.max="1000";ideas.min="0";ideas.max="5000";images.step=ideas.step="1";images.value=String(row.images);ideas.value=String(row.ideas);
  const c=node("article",undefined,"control-item");c.append(node("h3",labels[plan]));
  if(fixed)c.append(node("p","Imagens e ideias ilimitadas."));
  else{if(plan==="global")c.append(field("Sem teto global",unlimited));c.append(field("Imagens por dia",images),field("Pedidos de ideias por dia",ideas));}
  const sync=()=>{images.disabled=ideas.disabled=unlimited.checked;};unlimited.addEventListener("change",sync);sync();box.append(c);editors.push({plan,images,ideas,unlimited});
 }
 box.append(node("p","Uso global hoje: "+(data.usage.find(r=>r.mode==="image")?.total||0)+" imagens / "+(data.usage.find(r=>r.mode==="ideas")?.total||0)+" ideias. Sem teto global, o consumo da Cloudflare pode gerar cobranças. Tentativas após reserva consomem a cota dos planos limitados."),button("Salvar limites",async()=>{
  if(editors.some(e=>!e.images.value.trim()||!e.ideas.value.trim()||!e.images.checkValidity()||!e.ideas.checkValidity()))throw Error("Preencha os limites com números inteiros válidos.");
  if(!await confirmInApp("Alterar limites? Sem teto global, o consumo pode gerar cobranças."))return;
  await api("/api/control/studio-limits",{limits:editors.map(e=>({plan:e.plan,images:Number(e.images.value),ideas:Number(e.ideas.value),unlimited:e.unlimited.checked}))});toast("Limites atualizados.",true);await renderControl("studio-limits");
 }));container.append(box);
}

function renderCommercialAI(main){
 const box=panel("ZYNOX AI","Seu assistente comercial para lojas digitais. Crie textos e planeje vendas sem sair da plataforma.");
 const tutorial=node("section",undefined,"studio-tutorial");tutorial.append(node("h3","Como funciona"),node("p","Escolha uma categoria, descreva seu objetivo e envie. Revise o texto antes de usar. A IA não altera produtos nem envia mensagens automaticamente."),node("p","Não envie tokens, senhas, keys ou informações pessoais de clientes."));
 const topics=[["description","Descrição de produto","Crie uma descrição para uma licença de software de 30 dias, sem inventar benefícios."],["marketing","Divulgação","Crie um anúncio para uma loja de produtos digitais no Discord."],["embed","Embed Discord","Crie um anúncio com título, descrição e chamada para comprar."],["strategy","Estratégia de vendas","Sugira formas de melhorar a apresentação de uma loja digital."],["promotion","Promoções","Sugira uma campanha promocional transparente para clientes recorrentes."],["setup","Configuração da loja","Sugira uma checklist para organizar uma nova loja no Discord."],["support","Atendimento","Escreva uma resposta cordial para um cliente com dúvida sobre entrega."]];
 const category=node("select",undefined,"control-input"),examples=node("div",undefined,"studio-actions");
 for(const [id,label] of topics)category.append(new Option(label,id));
 const prompt=node("textarea",undefined,"control-input studio-prompt");prompt.rows=4;prompt.maxLength=2000;prompt.placeholder="Descreva o que você precisa...";
 const status=node("p","Verificando disponibilidade...","studio-status"),quota=node("p","","studio-status"),chat=node("div",undefined,"studio-chat");chat.setAttribute("role","log");status.setAttribute("role","status");
 let available=false,busy=false,checking=false;
 function syncComposer(){prompt.disabled=busy;send.disabled=busy||checking;send.textContent=busy?"Gerando...":"Enviar";}
 function add(who,text){const item=node("article",undefined,"studio-message "+who);item.append(node("p",text));chat.append(item);chat.scrollTop=chat.scrollHeight;return item;}
 function loadExample(){prompt.value=topics.find(t=>t[0]===category.value)[2];prompt.focus();}
 examples.append(button("Usar exemplo",loadExample),button("Limpar conversa",async()=>{if(!busy&&await confirmInApp("Limpar esta conversa?"))chat.replaceChildren();}),button("Abrir Studio",()=>navigate("studio")));
 async function refresh(){checking=true;syncComposer();try{const d=await api("/api/ai/status");if(!box.isConnected)return;available=d.available;quota.textContent="Textos e ideias restantes hoje: "+(d.remaining.ideas===null?"Ilimitados":d.remaining.ideas)+" (cota compartilhada com Studio).";if(!available)status.textContent="Workers AI indisponível. Confira a vinculação AI.";return available;}catch(e){available=false;status.textContent=e.message;return false;}finally{checking=false;syncComposer();}}
 const send=button("Enviar",async()=>{if(busy||checking)return;const message=prompt.value.trim();if(!message){status.textContent="Escreva sua solicitação.";prompt.focus();return;}if(!available&&!(await refresh()))return;busy=true;syncComposer();add("studio-user",message);prompt.value="";status.textContent="Gerando resposta...";
  try{const d=await api("/api/ai/generate",{topic:category.value,prompt:message});if(!box.isConnected)return;const item=add("studio-assistant",d.text);item.append(button("Copiar texto",async()=>{await navigator.clipboard.writeText(d.text);toast("Texto copiado.",true);}));chat.scrollTop=chat.scrollHeight;status.textContent="Resposta pronta para revisão.";}
  catch(e){status.textContent=e.message;prompt.value=message;}finally{busy=false;syncComposer();if(box.isConnected)await refresh();}
 });
 prompt.disabled=false;prompt.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();send.click();}});
 const composer=node("div",undefined,"studio-composer");composer.append(field("Sua mensagem",prompt),send);box.append(tutorial,field("Categoria",category),examples,quota,chat,status,composer,button("Verificar conexão novamente",async()=>{if(!busy&&!checking&&await refresh())status.textContent="Conexão disponível. Envie sua mensagem.";}));main.append(box);refresh().then(ok=>{if(ok)status.textContent="Como posso ajudar sua loja?";});
}

function renderFlowPanel(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Flow","Crie regras de automação para vendas confirmadas, entregas e estoque.");
 const status=node("p","Carregando..."),list=node("div"),history=node("div");
 const name=input("Nome da automação"),trigger=node("select",undefined,"control-input"),action=node("select",undefined,"control-input"),channel=input("ID do canal Discord"),threshold=input("Condição","number"),template=node("textarea",undefined,"control-input"),preview=node("p","");
 const triggers={sale_paid:"Venda confirmada",delivery_completed:"Entrega concluída",low_stock:"Estoque baixo"};
 const actions={notification:"Notificação no painel",discord:"Mensagem em canal Discord"};
 for(const [k,v] of Object.entries(triggers))trigger.append(new Option(v,k));
 for(const [k,v] of Object.entries(actions))action.append(new Option(v,k));
 threshold.min="0";threshold.max="1000000";threshold.step="1";threshold.value="0";name.maxLength=80;template.maxLength=800;template.rows=4;
 const condition=field("Valor mínimo da venda (R$)",threshold),channelField=field("ID do canal do seu servidor",channel);
 function refresh(){condition.firstChild.textContent=trigger.value==="low_stock"?"Alertar quando estoque for igual ou inferior a":"Valor mínimo do pedido (R$)";threshold.step=trigger.value==="low_stock"?"1":"0.01";threshold.max=trigger.value==="low_stock"?"1000000":"10000";channelField.hidden=action.value!=="discord";preview.textContent=template.value.replace(/\{produto\}/g,"Produto exemplo").replace(/\{variacao\}/g,"Premium").replace(/\{valor\}/g,"R$ 49,90").replace(/\{estoque\}/g,"2").replace(/\{pedido\}/g,"pedido-exemplo");}
 trigger.addEventListener("change",refresh);action.addEventListener("change",refresh);template.addEventListener("input",refresh);
 template.value="Nova venda confirmada: {produto} — {valor}.";
 const post=body=>api("/api/commerce/flow",{store_id:id,...body});
 async function load(){try{const d=await api("/api/commerce/flow?store="+encodeURIComponent(id));if(!box.isConnected)return;list.replaceChildren();history.replaceChildren();status.textContent=d.rules.length+"/20 regras cadastradas.";
  for(const f of d.rules){const c=node("article",undefined,"control-item");c.append(node("h3",f.name),node("p",triggers[f.trigger_type]+" → "+actions[f.action_type]),node("p",f.enabled?"Ativa":"Pausada"),node("p",f.template),button(f.enabled?"Pausar":"Ativar",async()=>{await post({action:"toggle",id:f.id,enabled:!f.enabled});await load();}));list.append(c);}
  const states={running:"Em execução",success:"Concluída",failed:"Falhou",uncertain:"Resultado incerto"};
  for(const r of d.runs)history.append(node("p",r.name+" · "+(states[r.status]||r.status)+" · "+formatDate(r.created_at)));
  if(!d.runs.length)history.append(node("p","Nenhuma execução registrada."));
 }catch(e){status.textContent=e.message;}}
 box.append(node("p","1. Escolha o gatilho. 2. Defina a condição. 3. Selecione a ação e escreva a mensagem."),field("Nome",name),field("Quando acontecer",trigger),condition,field("Executar ação",action),channelField,field("Mensagem",template),node("p","Variáveis disponíveis: {produto}, {variacao}, {valor}, {estoque}, {pedido}."),node("h3","Prévia"),preview,button("Criar automação",async()=>{if(!threshold.value.trim()||!threshold.checkValidity())throw Error("Condição inválida.");const value=Number(threshold.value);await post({action:"create",name:name.value,trigger_type:trigger.value,threshold:trigger.value==="low_stock"?value:Math.round(value*100),action_type:action.value,channel_id:channel.value.trim(),template:template.value});toast("Automação criada.",true);name.value="";await load();}),node("p","As regras são verificadas periodicamente. Estoque baixo gera no máximo um aviso por variação, regra e dia. Envios incertos não são repetidos automaticamente."),status,list,node("h3","Histórico de execução"),history);main.append(box);refresh();load();
}

function renderShieldPanel(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Shield","Proteja novas compras, controle reservas e gerencie a blacklist desta loja.");
 const status=node("p","Carregando..."),list=node("div"),events=node("div");
 const attempts=input("Tentativas","number"),pending=input("Pedidos","number"),discord=input("ID Discord"),reason=input("Motivo");
 attempts.min="1";attempts.max="30";attempts.step="1";pending.min="1";pending.max="20";pending.step="1";reason.maxLength=200;
 const post=b=>api("/api/commerce/shield",{store_id:id,...b});
 const labels={blacklist:"Conta bloqueada",attempt_limit:"Excesso de tentativas",pending_limit:"Limite de pedidos pendentes"};
 async function load(){try{const d=await api("/api/commerce/shield?store="+encodeURIComponent(id));if(!box.isConnected)return;attempts.value=d.settings.attempt_limit;pending.value=d.settings.pending_limit;list.replaceChildren();events.replaceChildren();status.textContent=d.blacklist.length+" bloqueios exibidos · "+d.events.length+" registros recentes.";
 for(const b of d.blacklist){const c=node("article",undefined,"control-item");c.append(node("h3",b.discord_id),node("p",b.reason),node("p",formatDate(b.created_at)),button("Desbloquear",async()=>{if(!await confirmInApp("Desbloquear esta conta para novas compras?"))return;await post({action:"unblock",discord_id:b.discord_id});await load();}));list.append(c);}
 if(!d.blacklist.length)list.append(node("p","Nenhum usuário bloqueado."));
 for(const e of d.events)events.append(node("p",e.discord_id+" · "+(labels[e.reason]||e.reason)+" · "+formatDate(e.created_at)));
 if(!d.events.length)events.append(node("p","Nenhum evento recente."));
 }catch(e){status.textContent=e.message;}}
 box.append(node("h3","Proteção de compras"),field("Tentativas por conta a cada janela de 10 minutos",attempts),field("Máximo de pedidos pendentes por cliente",pending),button("Salvar proteção",async()=>{if(!attempts.value||!pending.value||!attempts.checkValidity()||!pending.checkValidity())throw Error("Confira os limites.");await post({action:"settings",attempt_limit:Number(attempts.value),pending_limit:Number(pending.value)});toast("Proteção atualizada.",true);await load();}),node("h3","Blacklist"),field("ID do usuário Discord",discord),field("Motivo interno",reason),button("Bloquear novas compras",async()=>{if(!await confirmInApp("Bloquear novas compras deste usuário nesta loja? Pedidos existentes não serão cancelados."))return;await post({action:"block",discord_id:discord.value.trim(),reason:reason.value});discord.value=reason.value="";await load();}),status,list,node("h3","Eventos de segurança — últimos 30 dias"),events,node("p","O Shield bloqueia novas compras e reservas; não cancela pedidos pagos, não bane membros do servidor e não confirma pagamentos."));main.append(box);load();
}

function renderAnalytics(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Analytics","Indicadores de vendas com pagamento confirmado. Valores brutos, não lucro ou saldo bancário.");
 const from=input("Início","date"),to=input("Fim","date"),today=new Date().toISOString().slice(0,10),status=node("p",""),content=node("div");let generation=0,lastQuery="";
 from.max=to.max=today;to.value=today;
 const presets=node("div",undefined,"studio-actions");
 function setRange(days){from.value=new Date(Date.parse(today)-(days-1)*86400000).toISOString().slice(0,10);to.value=today;}
 for(const [label,days] of [["Hoje",1],["7 dias",7],["30 dias",30],["90 dias",90],["365 dias",365]])presets.append(button(label,()=>{setRange(days);return load();}));
 function params(){return new URLSearchParams({store:id,from:from.value,to:to.value}).toString();}
 function plot(series){
  const canvas=node("div",undefined,"analytics-chart"),svg=(tag,attrs={})=>{const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
  const graph=svg("svg",{viewBox:"0 0 640 240",role:"img","aria-label":"Receita diária em reais"}),max=Math.max(100,...series.map(s=>s.revenue_cents)),w=580;
  for(let i=0;i<=4;i++){const y=20+i*45;graph.append(svg("line",{x1:48,y1:y,x2:630,y2:y,stroke:"#49306b","stroke-dasharray":"3 4"}));const label=svg("text",{x:44,y:y+4,fill:"#bcb2cd","font-size":"10","text-anchor":"end"});label.textContent=(max*(4-i)/400).toFixed(0);graph.append(label);}
  const points=series.map((s,i)=>[48+(series.length===1?w/2:w*i/(series.length-1)),200-180*s.revenue_cents/max]);
  if(points.length>1)graph.append(svg("polyline",{points:points.map(p=>p.join(",")).join(" "),fill:"none",stroke:"#a855f7","stroke-width":"3","stroke-linejoin":"round"}));
  for(let i=0;i<points.length;i++){const [x,y]=points[i],point=svg("circle",{cx:x,cy:y,r:series.length>60?2:4,fill:"#c084fc"}),tip=svg("title");tip.textContent=series[i].day+": "+money(series[i].revenue_cents);point.append(tip);graph.append(point);}
  for(const [i,anchor] of [[0,"start"],[series.length-1,"end"]]){if(i===0&&series.length===1&&anchor==="end")continue;const t=svg("text",{x:points[i][0],y:224,fill:"#bcb2cd","font-size":"11","text-anchor":anchor});t.textContent=series[i].day;graph.append(t);}
  canvas.append(graph);return canvas;
 }
 const metric=(title,value,previous)=>{const card=node("article",undefined,"control-item");card.append(node("p",title),node("h2",value),node("small",previous));return card;};
 const delta=(a,b)=>b===0?(a===0?"Sem alteração":"Sem base anterior"):(a>=b?"+":"")+((a-b)/b*100).toFixed(1)+"% vs. período anterior";
 function ranking(title,rows,format){const section=node("section");section.append(node("h3",title));if(!rows.length)section.append(node("p","Sem vendas no período."));for(const [i,r] of rows.entries())section.append(node("p",(i+1)+". "+format(r)));return section;}
 async function load(){if(!from.value||!to.value||from.value>to.value){status.textContent="Escolha um período válido.";return;}const seq=++generation,q=params();status.textContent="Carregando...";lastQuery="";content.replaceChildren();
 try{const d=await api("/api/commerce/analytics?"+q);if(seq!==generation||!box.isConnected)return;lastQuery=q;status.textContent=d.range.from+" a "+d.range.to+" · UTC. Comparação: "+d.range.previousFrom+" a "+d.range.previousTo;
 const c=d.current,p=d.previous,kpis=node("div",undefined,"analytics-grid");kpis.append(metric("Receita bruta",money(c.revenue_cents),delta(c.revenue_cents,p.revenue_cents)),metric("Vendas",String(c.orders),delta(c.orders,p.orders)),metric("Ticket médio",money(c.average_cents),delta(c.average_cents,p.average_cents)),metric("Unidades vendidas",String(c.units),delta(c.units,p.units)),metric("Clientes compradores",String(c.customers),delta(c.customers,p.customers)),metric("Conversão de pedidos",d.checkout.rate===null?"Sem dados":(d.checkout.rate*100).toFixed(1)+"%",d.checkout.confirmed+" de "+d.checkout.total+" pedidos criados no período, confirmados até agora"));
 content.append(kpis,node("h3","Receita diária"),plot(d.series),ranking("Top 10 produtos",d.products,r=>r.name+" — "+r.units+" unidades · "+money(r.revenue_cents)),ranking("Top 10 clientes por receita",d.customers,r=>(r.username||"Cliente")+" — "+r.orders+" compras · "+money(r.revenue_cents)),node("p","Conversão de pedidos não é conversão de visitantes. Pagamentos confirmados no sistema podem incluir testes. Não deduz taxas, reembolsos externos ou custos."));}
 catch(e){if(seq===generation)status.textContent=e.message;}}
 box.append(presets,field("De (UTC)",from),field("Até (UTC)",to),button("Aplicar período",load),button("Exportar vendas CSV",async()=>{if(!lastQuery)throw Error("Carregue o relatório primeiro.");const r=await fetch("/api/commerce/analytics/export?"+lastQuery,{cache:"no-store"});if(!r.ok){const d=await r.json();throw Error(d.error||"Exportação indisponível.");}const url=URL.createObjectURL(await r.blob()),a=node("a");a.href=url;a.download="zynox-analytics.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}),status,content);main.append(box);setRange(30);load();
}

function renderMarketing(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Marketing","Planeje campanhas e publique anúncios no Discord, com a identidade da sua loja.");
 const status=node("p","Carregando..."),list=node("div"),name=input("Nome interno"),title=input("Título do anúncio"),message=node("textarea",undefined,"control-input"),image=input("URL HTTPS da arte"),channel=input("ID do canal Discord"),kind=node("select",undefined,"control-input"),coupon=node("select",undefined,"control-input"),when=input("Horário","datetime-local"),preview=node("article",undefined,"control-item");
 const kinds={promotion:"Promoção",launch:"Lançamento",restock:"Reposição de estoque",vip:"Campanha VIP (canal dedicado)",seasonal:"Campanha sazonal"};
 const states={draft:"Rascunho",scheduled:"Agendada",sending:"Enviando",sent:"Publicada",failed:"Falhou",uncertain:"Resultado incerto",cancelled:"Cancelada"};
 for(const [k,v] of Object.entries(kinds))kind.append(new Option(v,k));
 name.maxLength=80;title.maxLength=256;message.maxLength=1600;message.rows=5;image.maxLength=500;channel.maxLength=22;
 const localTime=d=>{const t=new Date(d.getTime()-d.getTimezoneOffset()*60000);return t.toISOString().slice(0,16);};when.value=localTime(new Date(Date.now()+600000));
 const post=b=>api("/api/commerce/marketing",{store_id:id,...b});
 function draw(){preview.replaceChildren(node("h3",title.value||"Título do anúncio"),node("p",message.value||"Sua mensagem aparecerá aqui."));if(coupon.value)preview.append(node("p","Cupom: "+coupon.selectedOptions[0].textContent));if(image.value){try{const u=new URL(image.value);if(u.protocol==="https:"){const img=node("img");img.src=u.href;img.alt="Prévia da arte";img.referrerPolicy="no-referrer";img.style.cssText="max-width:100%;max-height:280px;object-fit:contain;border-radius:10px";preview.append(img);}}catch{}}}
 for(const el of [title,message,image,coupon])el.addEventListener("change",draw);
 title.addEventListener("input",draw);message.addEventListener("input",draw);
 async function load(){try{const d=await api("/api/commerce/marketing?store="+encodeURIComponent(id));if(!box.isConnected)return;const old=coupon.value;coupon.replaceChildren(new Option("Sem cupom",""),...d.coupons.map(c=>new Option(c.code,c.id)));if(d.coupons.some(c=>c.id===old))coupon.value=old;list.replaceChildren();status.textContent=d.rows.length+" campanhas recentes.";
 for(const m of d.rows){const c=node("article",undefined,"control-item");c.append(node("h3",m.name),node("p",kinds[m.kind]+" · "+states[m.status]),node("p",formatDate(m.scheduled_at)),node("p",m.title));if(m.code)c.append(node("p","Cupom "+m.code+" · "+m.coupon_orders+" pedidos confirmados com o código desde a publicação (não é atribuição exclusiva)."));if(m.error_code)c.append(node("p","Registro: "+m.error_code));
 if(m.status==="sent"&&m.discord_message_id&&ZYNOX.store.guild_id){const a=node("a","Abrir anúncio no Discord");a.href="https://discord.com/channels/"+ZYNOX.store.guild_id+"/"+m.channel_id+"/"+m.discord_message_id;a.target="_blank";a.rel="noopener noreferrer";c.append(a);}
 if(m.status==="draft")c.append(button("Agendar rascunho",async()=>{if(await confirmInApp("Autorizar publicação no canal configurado?")){await post({action:"schedule",id:m.id});await load();}}));
 if(["draft","scheduled"].includes(m.status))c.append(button("Cancelar",async()=>{if(await confirmInApp("Cancelar campanha?")){await post({action:"cancel",id:m.id});await load();}},true));list.append(c);}
 if(!d.rows.length)list.append(node("p","Nenhuma campanha cadastrada."));draw();}catch(e){status.textContent=e.message;}}
 async function save(draft){const at=new Date(when.value);if(!Number.isFinite(at.getTime()))throw Error("Informe a data e hora.");if(!await confirmInApp(draft?"Salvar rascunho?":"Autorizar a publicação automática neste canal?"))return;await post({action:"create",draft,name:name.value,kind:kind.value,channel_id:channel.value.trim(),title:title.value,message:message.value,image_url:image.value,coupon_id:coupon.value,scheduled_at:at.toISOString()});toast(draft?"Rascunho salvo.":"Campanha agendada.",true);await load();}
 box.append(node("p","Selecione um canal da própria loja. Para campanhas VIP, configure um canal exclusivo no Discord; o Marketing não altera permissões nem restringe o acesso ao cupom."),field("Nome interno",name),field("Tipo",kind),field("ID do canal",channel),field("Título",title),field("Mensagem",message),field("URL HTTPS da arte (opcional)",image),field("Cupom",coupon),field("Data e hora local do dispositivo",when),button("Criar texto no ZYNOX AI",()=>navigate("ai")),button("Criar arte no ZYNOX AI",()=>navigate("ai")),node("h3","Prévia do anúncio"),preview,button("Salvar rascunho",()=>save(true)),button("Agendar publicação",()=>save(false)),node("p","Publicação verificada periodicamente. Nenhum ping automático ou reenvio de resultado incerto."),status,list);main.append(box);draw();load();
}

function renderMarketplace(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Marketplace","Divulgue sua loja no catálogo público da plataforma mediante aprovação.");
 const status=node("p","Carregando..."),description=node("textarea",undefined,"control-input"),category=node("select",undefined,"control-input"),visible=node("input");visible.type="checkbox";description.maxLength=500;description.rows=4;
 const names={software:"Software",design:"Design",educacao:"Educação",servicos:"Serviços",jogos:"Jogos",outros:"Outros"};
 const link=node("a","Abrir Marketplace");link.href="/marketplace";link.target="_blank";link.rel="noopener noreferrer";
 const submit=button("Salvar perfil comercial",async()=>{if(!await confirmInApp("Salvar perfil? Se aprovado e visível, o catálogo de produtos ficará público no Marketplace."))return;await api("/api/commerce/marketplace",{store_id:id,visible:visible.checked,description:description.value,category:category.value});toast("Perfil atualizado.",true);await load();});submit.disabled=true;
 async function load(){try{const d=await api("/api/commerce/marketplace?store="+encodeURIComponent(id));if(!box.isConnected)return;category.replaceChildren(...d.categories.map(k=>new Option(names[k],k)));const m=d.profile;if(m){category.value=m.category;description.value=m.description;visible.checked=!!m.visible;status.textContent="Moderação: "+({pending:"Aguardando análise",approved:"Aprovada",rejected:"Reprovada"})[m.status]+(m.visible?" · Visibilidade solicitada":" · Oculta");}else status.textContent="Sua loja ainda não participa.";submit.disabled=false;}catch(e){status.textContent=e.message;}}
 box.append(link,status,field("Categoria",category),field("Descrição comercial pública",description),field("Participar do catálogo público",visible),submit,node("p","Alterar categoria ou descrição exige nova revisão. Desativar a visibilidade remove a loja da descoberta pública, mas não desativa o endereço direto da vitrine."));main.append(box);load();
}
async function controlMarketplace(container){
 const d=await api("/api/control/marketplace"),box=panel("Moderação do Marketplace","Analise perfis, avaliações e denúncias.");
 const post=async b=>{await api("/api/control/marketplace",b);toast("Moderação registrada.",true);await renderControl("marketplace");};
 box.append(node("h3","Lojas"));
 for(const m of d.profiles){const c=node("article",undefined,"control-item");c.append(node("h3",m.name),node("p",m.category+" · "+m.status+(m.visible?" · Visibilidade solicitada":" · Oculta")),node("p",m.description),button("Aprovar",()=>post({action:"profile",store_id:m.store_id,status:"approved",featured:false})),button("Aprovar e destacar",()=>post({action:"profile",store_id:m.store_id,status:"approved",featured:true})),button("Retirar do catálogo",async()=>{if(await confirmInApp("Retirar esta loja do Marketplace?"))await post({action:"profile",store_id:m.store_id,status:"rejected",featured:false});},true));box.append(c);}
 box.append(node("h3","Denúncias abertas"));
 for(const r of d.reports){const c=node("article",undefined,"control-item");c.append(node("p",r.name+" · "+r.reason+" · "+formatDate(r.created_at)),button("Marcar como analisada",()=>post({action:"resolve",id:r.id})));box.append(c);}
 box.append(node("h3","Avaliações pendentes"));
 for(const r of d.reviews){const c=node("article",undefined,"control-item");c.append(node("p",r.name+" · "+r.rating+"/5"),node("p",r.comment),button("Publicar avaliação",()=>post({action:"review",store_id:r.store_id,user_id:r.user_id,status:"approved"})),button("Rejeitar",()=>post({action:"review",store_id:r.store_id,user_id:r.user_id,status:"rejected"}),true));box.append(c);}
 container.append(box);
}

function renderDeveloperApi(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX API","Integre seu sistema à loja com credenciais independentes e permissões específicas.");
 const status=node("p","Carregando..."),name=input("Nome da integração"),endpoint=input("https://seu-dominio.com/webhook"),list=node("div"),hooks=node("div"),history=node("div"),secret=node("div");
 const labels={"products:read":"Consultar produtos","stock:read":"Consultar estoque","orders:read":"Consultar pedidos"};
 const checks=Object.entries(labels).map(([k,v])=>{const c=node("input");c.type="checkbox";return {scope:k,control:c,field:field(v,c)};});
 const post=b=>api("/api/commerce/api",{store_id:id,...b});
 function showSecret(label,value){
  const line=input("Segredo");line.value=value;line.readOnly=true;line.autocomplete="off";line.spellcheck=false;
  secret.replaceChildren(node("h3",label),node("p","Copie agora. Não será exibido novamente. Não compartilhe nem coloque em código público."),line,button("Copiar",async()=>{await navigator.clipboard.writeText(value);toast("Copiado.",true);}),button("Ocultar",()=>secret.replaceChildren()));
 }
 const create=button("Gerar credencial",async()=>{const scopes=checks.filter(c=>c.control.checked).map(c=>c.scope);if(!scopes.length)throw Error("Escolha pelo menos uma permissão.");const d=await post({action:"create",name:name.value,scopes});showSecret("Nova credencial",d.token);name.value="";await load();});
 const createWebhook=button("Cadastrar webhook",async()=>{if(!await confirmInApp("Autorizar envio de eventos de pedidos ao endpoint informado?"))return;const d=await post({action:"webhook_create",url:endpoint.value.trim()});showSecret("Segredo de assinatura HMAC",d.secret);endpoint.value="";await load();});
 async function load(){try{const d=await api("/api/commerce/api?store="+encodeURIComponent(id));if(!box.isConnected)return;list.replaceChildren();hooks.replaceChildren();history.replaceChildren();create.disabled=false;createWebhook.disabled=!d.webhooks_configured;status.textContent=d.webhooks_configured?"API e webhooks configurados.":"API disponível. Webhooks exigem configuração pelo administrador.";
 for(const c of d.credentials){const card=node("article",undefined,"control-item");let scopes=[];try{scopes=JSON.parse(c.scopes);}catch{}card.append(node("h3",c.name),node("p","••••"+c.token_hint+" · "+(c.revoked_at?"Revogada":"Ativa")),node("p",scopes.map(k=>labels[k]||k).join(" · ")),node("p","Último uso: "+(c.last_used_at?formatDate(c.last_used_at):"Nunca")));if(!c.revoked_at)card.append(button("Revogar",async()=>{if(await confirmInApp("Revogar esta credencial imediatamente?")){await post({action:"revoke",id:c.id});await load();}},true));list.append(card);}
 if(!d.credentials.length)list.append(node("p","Nenhuma credencial criada."));
 for(const w of d.webhooks){const c=node("article",undefined,"control-item");c.append(node("p",w.url+" · "+(w.enabled?"Ativo":"Desativado")));if(w.enabled)c.append(button("Desativar",async()=>{if(await confirmInApp("Desativar este webhook?")){await post({action:"webhook_disable",id:w.id});await load();}},true));hooks.append(c);}
 const states={sending:"Enviando",sent:"Entregue",failed:"Falhou",uncertain:"Resultado incerto"};
 for(const r of d.deliveries)history.append(node("p",r.event+" · "+states[r.status]+" · "+formatDate(r.updated_at)));
 if(!d.deliveries.length)history.append(node("p","Nenhuma entrega registrada."));
 }catch(e){status.textContent=e.message;}}
 const docs=node("a","Documentação da API v1");docs.href="/api-docs.html";docs.target="_blank";docs.rel="noopener noreferrer";
 create.disabled=createWebhook.disabled=true;
 box.append(docs,status,node("h3","Credenciais"),field("Nome",name),...checks.map(c=>c.field),create,secret,list,node("h3","Webhooks"),node("p","Eventos sale.paid e sale.delivered. Somente destinos HTTPS aprovados pela administração são aceitos."),field("Endpoint autorizado",endpoint),createWebhook,hooks,node("h3","Histórico de entregas"),history);main.append(box);load();
}

function renderBackup(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Backup","Arquivos criptografados e restauração seletiva das configurações da loja.");
 const status=node("p","Carregando..."),list=node("div"),automatic=node("input");automatic.type="checkbox";
 const post=b=>api("/api/commerce/backup",{store_id:id,...b});
 const save=button("Salvar frequência",async()=>{await post({action:"settings",enabled:automatic.checked});toast("Preferência salva.",true);await load();});
 const create=button("Criar backup manual",async()=>{await post({action:"create"});toast("Backup criado.",true);await load();});
 save.disabled=create.disabled=true;
 async function load(){
 try{const d=await api("/api/commerce/backup?store="+encodeURIComponent(id));if(!box.isConnected)return;automatic.checked=!!d.settings.enabled;save.disabled=create.disabled=!d.available;
 status.textContent=(d.available?"Criptografia configurada.":"Configure BACKUP_ENCRYPTION_KEY na Cloudflare.")+" · "+d.backups.length+"/30 backups · Última tentativa automática: "+(d.settings.last_auto_at?formatDate(d.settings.last_auto_at):"Nunca");
 list.replaceChildren();
 for(const b of d.backups){
 const c=node("article",undefined,"control-item"),detail=node("div");
 c.append(node("h3",({manual:"Backup manual",automatic:"Backup automático",pre_restore:"Backup pré-restauração"})[b.kind]),node("p",formatDate(b.created_at)+" · "+Math.ceil(b.size_bytes/1024)+" KB"));
 const download=node("a","Baixar arquivo criptografado");download.href="/api/commerce/backup?"+new URLSearchParams({store:id,download:b.id});download.download="zynox-backup-"+b.id+".zynox";c.append(download);
 const inspect=button("Verificar integridade e restaurar",async()=>{const data=await post({action:"inspect",id:b.id});const s=data.summary;detail.replaceChildren(node("p","Integridade verificada · "+s.products+" produtos · "+s.variants+" variações · "+s.stock+" registros de estoque disponível · "+s.flows+" automações"));
 const opts=[["branding","Identidade visual",s.branding],["shield","Limites de proteção",s.shield],["products","Apresentação de produtos existentes",s.products>0&&s.products<=40]];
 const controls=opts.map(([key,label,allowed])=>{const input=node("input");input.type="checkbox";input.disabled=!allowed;detail.append(field(label,input));return {key,input};});
 detail.append(node("p","Não recria produtos apagados, não altera preços, não reativa estoque ou licenças e não republica anúncios. A restauração de produtos é limitada a 40 registros."),button("Restaurar seleção",async()=>{const sections=controls.filter(x=>x.input.checked&&!x.input.disabled).map(x=>x.key);if(!sections.length)throw Error("Selecione uma seção.");if(!await confirmInApp("Substituir as configurações selecionadas? Um backup do estado atual será criado antes."))return;await post({action:"restore",id:b.id,sections,confirm:"RESTAURAR"});toast("Restauração concluída.",true);await load();}));
 });
 inspect.disabled=!d.available;c.append(inspect,button("Excluir backup",async()=>{if(await confirmInApp("Excluir permanentemente este backup?")){await post({action:"delete",id:b.id});await load();}},true),detail);list.append(c);
 }
 if(!d.backups.length)list.append(node("p","Nenhum backup criado."));
 }catch(e){status.textContent=e.message;}
 }
 box.append(node("p","Backups automáticos diários quando ativados, com retenção de sete dias. Arquivos manuais e pré-restauração permanecem até a exclusão. Máximo de 30 arquivos por loja."),field("Backup automático diário",automatic),save,create,status,node("p","Os arquivos incluem configurações, produtos, variações, automações e estoque disponível já criptografado. A restauração direta é limitada à identidade visual, limites de segurança e apresentação de produtos existentes. Não há importação de arquivos externos nesta versão."),list);main.append(box);load();
}

function renderMigration(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Migration","Importe catálogos e estoque por CSV, com validação antes de salvar.");
 const kind=node("select",undefined,"control-input"),variant=node("select",undefined,"control-input"),channel=node("select",undefined,"control-input"),file=node("input"),status=node("p","Carregando..."),report=node("div");
 kind.append(new Option("Produtos e variações","products"),new Option("Keys de estoque","stock"));file.type="file";file.accept=".csv,text/csv";let csv="",validated=false,ready=false,revision=0;
 const post=b=>api("/api/commerce/migration",{store_id:id,...b});
 const cf=field("Canal para os novos produtos",channel),vf=field("Variação de estoque finito",variant);
 const reset=()=>{revision++;validated=false;commit.disabled=true;report.replaceChildren();};
 function sync(){cf.hidden=kind.value!=="products";vf.hidden=kind.value!=="stock";reset();}
 function downloadTemplate(){const data=kind.value==="products"?'nome;descricao;variacao;preco_centavos\r\nProduto exemplo;Descricao;Mensal;1990\r\nProduto exemplo;Descricao;Anual;9990\r\n':'key\r\nEXEMPLO-SUBSTITUA-ANTES-DE-IMPORTAR\r\n';const u=URL.createObjectURL(new Blob(["\uFEFF"+data],{type:"text/csv;charset=utf-8"})),a=node("a");a.href=u;a.download="modelo-"+kind.value+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 const exportLink=node("a","Exportar catálogo CSV");exportLink.href="/api/commerce/migration?"+new URLSearchParams({store:id,export:"products"});exportLink.download="zynox-catalogo.csv";
 function payload(action){return {action,kind:kind.value,channel_id:channel.value,variant_id:variant.value,csv,...(action==="import"?{confirm:"IMPORTAR"}:{})};}
 function renderReport(d){report.replaceChildren(node("h3",d.valid?"Validação aprovada":"Corrija os erros do arquivo"));for(const e of d.errors||[])report.append(node("p",(e.line?"Registro "+e.line+": ":"")+e.error));for(const r of d.preview||[])report.append(node("p",r.name?r.name+" — "+r.variants+" variação(ões)":"Registro "+r.line+" — "+r.status));}
 const preview=button("Validar e pré-visualizar",async()=>{if(!ready||!csv)throw Error("Selecione um arquivo CSV.");reset();const rev=revision,d=await post(payload("preview"));if(rev!==revision||!box.isConnected)return;renderReport(d);validated=d.valid;commit.disabled=!validated;});
 const commit=button("Confirmar importação",async()=>{if(!validated||!csv)throw Error("Valide o arquivo primeiro.");const rev=revision;if(!await confirmInApp("Importar os registros validados? Novos produtos serão rascunhos. Keys serão inseridas apenas na variação escolhida."))return;if(rev!==revision||!validated)return;const d=await post(payload("import"));if(rev!==revision)return;reset();if(!d.imported){renderReport(d);return;}csv="";file.value="";status.textContent=d.partial?"Importação concluída com itens ignorados por alterações simultâneas: "+d.changed+"/"+d.expected+" registros.":"Importação concluída: "+d.changed+" registros gravados.";});
 commit.disabled=preview.disabled=true;
 kind.onchange=()=>{csv="";file.value="";sync();};channel.onchange=variant.onchange=reset;
 file.onchange=async()=>{reset();const rev=revision;csv="";const f=file.files?.[0];if(!f)return;if(f.size>100000){status.textContent="O arquivo deve ter até 100 KB.";file.value="";return;}const text=await f.text();if(rev!==revision)return;csv=text;status.textContent="Arquivo selecionado: "+f.name;};
 box.append(node("p","Até 50 registros por arquivo e 25 produtos. Use preços em centavos: 1990 = R$ 19,90. Não importe o exemplo de key sem substituí-lo."),field("Tipo de importação",kind),cf,vf,button("Baixar modelo CSV",downloadTemplate),exportLink,field("Arquivo CSV",file),preview,commit,status,report,node("p","Nenhuma key será exibida na prévia ou exportada. Duplicatas são verificadas dentro da variação, inclusive estoque vendido. Licenças gerenciadas pela ZYNOX devem ser importadas pelo módulo License."));main.append(box);sync();
 Promise.all([api("/api/commerce/migration?store="+encodeURIComponent(id)),api("/api/store/channels?store="+encodeURIComponent(id))]).then(([d,c])=>{if(!box.isConnected)return;variant.append(...d.variants.map(v=>new Option(v.product+" / "+v.name,v.id)));channel.append(...(c.channels||[]).filter(v=>v.available).map(v=>new Option(v.name||v.id,v.id)));ready=true;preview.disabled=false;status.textContent=d.stock_configured?"Pronto para importar.":"Catálogo disponível; estoque exige configuração da criptografia.";}).catch(e=>status.textContent=e.message);
}

function renderGiveaways(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Giveaways","Sorteios gratuitos com participação única por conta, requisitos de cargo e seleção aleatória.");
 const title=input("Nome do sorteio"),prize=node("textarea",undefined,"control-input"),channel=node("select",undefined,"control-input"),role=input("ID do cargo opcional"),count=input("Vencedores","number"),ends=input("Encerramento","datetime-local"),status=node("p","Carregando..."),list=node("div");
 title.maxLength=150;prize.maxLength=800;role.maxLength=22;count.min="1";count.max="10";count.value="1";count.step="1";
 const localDate=new Date(Date.now()+86400000);ends.value=new Date(localDate.getTime()-localDate.getTimezoneOffset()*60000).toISOString().slice(0,16);
 const labels={publishing:"Publicando",open:"Aberto",closed:"Encerrado",cancelled:"Cancelado",uncertain:"Publicação incerta"};
 const results={pending:"Aguardando anúncio",sending:"Enviando",sent:"Publicado",failed:"Falha no anúncio",uncertain:"Envio incerto"};
 const post=b=>api("/api/commerce/giveaways",{store_id:id,...b});
 async function load(){try{const d=await api("/api/commerce/giveaways?store="+encodeURIComponent(id));if(!box.isConnected)return;list.replaceChildren();status.textContent=d.rows.length+" sorteios recentes.";
 for(const g of d.rows){const c=node("article",undefined,"control-item");c.append(node("h3",g.title),node("p",g.prize),node("p",labels[g.status]+" · "+g.participants+" participantes · "+g.winner_count+" vagas"),node("p","Encerramento: "+formatDate(g.ends_at)));
 if(g.status==="closed"){c.append(node("p","Resultado: "+results[g.result_status]));const w=d.winners.filter(w=>w.giveaway_id===g.id);for(const x of w)c.append(node("p",x.position+"º — Discord ID "+x.discord_id));if(!w.length)c.append(node("p","Nenhum vencedor elegível."));}
 if(g.message_id&&ZYNOX.store.guild_id){const a=node("a","Abrir no Discord");a.href="https://discord.com/channels/"+ZYNOX.store.guild_id+"/"+g.channel_id+"/"+g.message_id;a.target="_blank";a.rel="noopener noreferrer";c.append(a);}
 if(g.status==="open")c.append(button("Cancelar",async()=>{if(await confirmInApp("Cancelar este sorteio? Novas participações serão bloqueadas, mas o anúncio original permanecerá no Discord.")){await post({action:"cancel",id:g.id});await load();}},true));list.append(c);}
 if(!d.rows.length)list.append(node("p","Nenhum sorteio criado."));}catch(e){status.textContent=e.message;}}
 const publish=button("Publicar sorteio gratuito",async()=>{const at=new Date(ends.value);if(!Number.isFinite(at.getTime())||!count.value||!count.checkValidity())throw Error("Confira data e quantidade de vencedores.");if(!await confirmInApp("Publicar o sorteio no canal selecionado? Confirme que o prêmio e os requisitos são legítimos, gratuitos e permitidos."))return;await post({action:"create",confirm:"PUBLICAR",title:title.value,prize:prize.value,channel_id:channel.value,role_id:role.value.trim(),winner_count:Number(count.value),ends_at:at.toISOString()});toast("Sorteio publicado.",true);await load();});publish.disabled=true;
 box.append(node("p","Não exija pagamento ou compra para participar. Cabe ao vendedor verificar as regras aplicáveis à promoção e entregar o prêmio. O cargo, se informado, é verificado no momento da participação."),field("Título",title),field("Prêmio e regras",prize),field("Canal autorizado",channel),field("Cargo necessário (opcional)",role),field("Número de vencedores",count),field("Encerramento (horário do dispositivo)",ends),publish,node("p","Até cinco sorteios ativos por loja e 5.000 contas por sorteio. Resultados são publicados periodicamente, sem reenvio automático se houver dúvida sobre o envio."),status,list);main.append(box);
 api("/api/store/channels?store="+encodeURIComponent(id)).then(d=>{if(!box.isConnected)return;channel.append(...(d.channels||[]).filter(c=>c.available).map(c=>new Option(c.name||c.id,c.id)));publish.disabled=!channel.options.length;}).catch(e=>status.textContent=e.message);load();
}

function renderInvites(main){
 const id=ZYNOX.store?.id;if(!id)return;
 const box=panel("ZYNOX Invites","Indicações confirmadas pela loja, ranking, pontos e cargo VIP por meta.");
 const enabled=node("input");enabled.type="checkbox";
 const goal=input("Meta","number"),points=input("Pontos por indicação","number"),role=input("ID do cargo VIP opcional"),status=node("p","Carregando..."),ranking=node("div"),history=node("div");
 goal.min="1";goal.max="1000";goal.step="1";points.min="0";points.max="1000";points.step="1";
 const post=b=>api("/api/commerce/invites",{store_id:id,...b});
 const save=button("Salvar configurações",async()=>{if(!goal.value||!points.value||!goal.checkValidity()||!points.checkValidity())throw Error("Confira os limites.");await post({action:"settings",enabled:enabled.checked,goal:Number(goal.value),points:Number(points.value),role_id:role.value.trim()});toast("Configuração salva.",true);await load();});
 save.disabled=true;
 async function load(){try{const d=await api("/api/commerce/invites?store="+encodeURIComponent(id));if(!box.isConnected)return;enabled.checked=!!d.settings.enabled;goal.value=d.settings.goal;points.value=d.settings.points;role.value=d.settings.role_id||"";save.disabled=false;status.textContent=d.settings.enabled?"Indicações habilitadas.":"Indicações desativadas.";ranking.replaceChildren();history.replaceChildren();
 for(const [i,r] of d.ranking.entries())ranking.append(node("p",(i+1)+"º · "+r.inviter_id+" — "+r.total+" indicações aprovadas · "+r.points+" pontos"));
 if(!d.ranking.length)ranking.append(node("p","Nenhuma indicação aprovada."));
 for(const r of d.referrals){const c=node("article",undefined,"control-item");c.append(node("h3","Indicado: "+r.invitee_id),node("p","Indicador: "+r.inviter_id),node("p",({pending:"Pendente",approved:"Aprovada",rejected:"Rejeitada"})[r.status]+" · "+formatDate(r.created_at)+" · "+r.points+" pontos"));
 if(r.status==="pending")c.append(button("Aprovar indicação",async()=>{if(!await confirmInApp("Você verificou que esta pessoa realmente foi indicada por esse membro? O bot verifica permanência e membros, mas não identifica qual link Discord foi utilizado."))return;await post({action:"approve",invitee_id:r.invitee_id,confirm:"VERIFICADO"});await load();}),button("Rejeitar",async()=>{if(await confirmInApp("Rejeitar definitivamente esta indicação?")){await post({action:"reject",invitee_id:r.invitee_id});await load();}},true));history.append(c);}
 if(!d.referrals.length)history.append(node("p","Nenhuma indicação registrada."));}catch(e){status.textContent=e.message;}}
 box.append(node("p","Use /indicar para gerar o código, /convite codigo para registrar a indicação e /indicacoes para consultar o ranking. A indicação exige revisão do vendedor e 24 horas de permanência do indicado."),field("Ativar indicações",enabled),field("Meta para receber cargo",goal),field("Pontos por indicação aprovada (com Rewards ativo)",points),field("Cargo VIP opcional sem permissões administrativas",role),save,button("Registrar comandos Discord",async()=>{if(await confirmInApp("Registrar os três comandos de indicação neste servidor?")){await post({action:"commands"});toast("Comandos registrados.",true);}}),status,node("h3","Ranking de indicações"),ranking,node("h3","Histórico e aprovação"),history,node("p","Uma indicação por conta, sem autoindicação. Não há rastreamento automático dos links de convite do Discord; o cargo concedido não é revogado automaticamente."));main.append(box);load();
}

async function controlPlanCatalog(container){
 const d=await api("/api/control/plans"),box=panel("ZYNOX Plans","Configure os três planos existentes, mantendo identificadores e assinaturas atuais.");
 const durations=["7 dias","15 dias","30 dias","90 dias","1 ano","Vitalício"],labels={analytics:"Analytics",marketing:"Marketing",flow:"Flow",marketplace:"Marketplace",api:"API",backup:"Backup",migration:"Migration",branding:"White Label",giveaways:"Giveaways",invites:"Invites"};
 for(const p of d.plans){
 const card=node("article",undefined,"control-item"),name=input("Nome"),desc=node("textarea",undefined,"control-input"),benefits=node("textarea",undefined,"control-input"),stores=input("Sem limite","number"),products=input("Sem limite","number");
 name.value=p.name;name.maxLength=40;desc.value=p.description;desc.maxLength=300;benefits.value=p.benefits.join("\n");benefits.rows=5;stores.value=p.store_limit??"";products.value=p.product_limit??"";stores.min=products.min="1";stores.max="10000";products.max="100000";
 const prices=p.prices_cents.map((v,i)=>{const f=input("Preço em reais","number");f.value=(v/100).toFixed(2);f.min="0";f.max="1000000";f.step="0.01";return {field:field(durations[i]+" (R$)",f),input:f};});
 const modules=d.modules.map(k=>{const c=node("input");c.type="checkbox";c.checked=p.management_modules[k]!==false;return {key:k,input:c,field:field(labels[k]||k,c)};});
 card.append(node("h3",p.plan.toUpperCase()),field("Nome comercial",name),field("Descrição",desc),field("Benefícios (um por linha)",benefits),...prices.map(x=>x.field),field("Máximo de lojas (vazio = ilimitado)",stores),field("Produtos por loja (vazio = ilimitado)",products),node("h3","Acesso ao gerenciamento"),...modules.map(x=>x.field),button("Salvar plano",async()=>{if(prices.some(x=>!x.input.value||!x.input.checkValidity())||!stores.checkValidity()||!products.checkValidity())throw Error("Confira preços e limites.");if(!await confirmInApp("Salvar alterações para este plano? Os limites afetam novas criações; assinaturas e registros existentes não serão removidos."))return;await api("/api/control/plans",{plan:p.plan,name:name.value,description:desc.value,benefits:benefits.value.split("\n").map(x=>x.trim()).filter(Boolean),prices_cents:prices.map(x=>Math.round(Number(x.input.value)*100)),store_limit:stores.value===""?null:Number(stores.value),product_limit:products.value===""?null:Number(products.value),management_modules:Object.fromEntries(modules.map(x=>[x.key,x.input.checked]))});toast("Plano atualizado.",true);await renderControl("plans-catalog");}));box.append(card);
 }
 box.append(node("p","Os preços são informativos; não existe cobrança automática. As permissões afetam as rotas de gerenciamento da loja, sem desligar automações ou entregas existentes. Limites do Studio permanecem na aba própria; Premium mantém imagens e ideias ilimitadas."),button("Limites do Studio",()=>renderControl("studio-limits")));container.append(box);
}

async function controlAIConnection(container){
 const d=await api("/api/control/ai"),box=panel("Conexão das IAs","Diagnóstico exclusivo do DONO. Os testes executam chamadas reais ao provedor e podem consumir cota ou gerar cobrança.");
 box.append(node("p","Workers AI: "+(d.binding?"Binding conectado (modelos ainda não testados)":"Não configurado")),node("p","R2 de imagens: "+(d.media?"Conectado":"Não configurado")),node("p","Limitador de diagnóstico: "+(d.diagnostics?"Configurado":"Indisponível")));
 const labels={moderation:"Moderação de conteúdo",text:"Texto comercial e ideias",image:"Geração de imagens"};
 for(const [mode,model] of Object.entries(d.models)){const c=node("article",undefined,"control-item"),status=node("p","Não testado nesta sessão."),run=button("Testar modelo",async()=>{if(!await confirmInApp("Executar teste real? A chamada consome a franquia do Workers AI."))return;status.textContent="Testando...";try{const r=await api("/api/control/ai",{mode});status.textContent=(r.ok?"Teste aprovado":"Falha: "+r.error)+" · "+r.duration_ms+" ms";}catch(e){status.textContent=e.message;}});run.disabled=!d.binding||!d.diagnostics;c.append(node("h3",labels[mode]||"Imagem — rápida"),node("p",model),status,run);box.append(c);}
 box.append(node("p","Execute um teste por minuto. O diagnóstico não envia dados de clientes e não publica conteúdo."),button("Limites do Studio",()=>renderControl("studio-limits")));container.append(box);
}
