/**
 * DemoBot — gera demandas de demonstração continuamente para que a
 * profissional sempre tenha pedidos novos para avaliar, propor valor,
 * aceitar ou recusar. Só roda no modo demo (localStorage); com Supabase
 * ligado, quem cuida disso é a Edge Function demand-bot.
 */
const RGDemoBot = (() => {
  const LAST_KEY = 'rg_demo_bot_last';
  const MIN_OPEN = 3;
  const MAX_TOTAL = 80;
  const TICK_MS = 60 * 1000;
  const THROTTLE_MS = 20 * 1000;

  const NEIGHBORHOODS = ['Centro', 'Campestre', 'Utinga'];
  const STREETS = [
    'Rua das Flores', 'Av. Brasil', 'Rua XV de Novembro', 'Rua São João',
    'Av. Dom Pedro II', 'Rua das Acácias', 'Rua Voluntários da Pátria',
    'Rua Coronel Oliveira', 'Av. João Pessoa', 'Rua Barão de Tatui'
  ];
  const TIMES = ['Manhã (8h–12h)', 'Tarde (13h–17h)'];
  const DESCRIPTIONS = {
    'Elétrica': [
      'Disjuntor desarmando toda vez que ligo o chuveiro.',
      'Tomada da sala está solta e com faísca.',
      'Luminária da cozinha queimada e o interruptor não funciona.',
      'Instalar ventilador de teto no quarto.'
    ],
    'Hidráulica': [
      'Torneira da cozinha pingando sem parar.',
      'Vazamento embaixo do tanque do vaso sanitário.',
      'Chuveiro com pouca pressão de água.',
      'Bia do banheiro precisa ser trocada.'
    ],
    'Pintura': [
      'Pintar um quarto de 3x3m, parede com umidade antiga.',
      'Retocar a cor da sala e trocar a cor da porta.',
      'Pintura de fechamento de parede rachada.'
    ],
    'Montagem de Móveis': [
      'Montar guarda-roupa novo que chegou da loja.',
      'Montar estante e mesa de escritório.',
      'Trocar ferragens de um armário embutido.'
    ],
    'Reparos Gerais': [
      'Porta do quarto emperrando, precisa de ajuste.',
      'Trocar maçaneta quebrada da porta da cozinha.',
      'Consertar fecho da janela do banheiro.',
      'Pequeno reparo geral em casa — lista de itens na avaliação.'
    ],
    'Manutenção Preventiva': [
      'Revisão geral: torneiras, disjuntores e fechaduras.',
      'Vistoria preventiva antes das férias.',
      'Limpeza de calhas e revisão de telhado.'
    ]
  };

  function isDemoMode() {
    return !(window.RG_CONFIG && RG_CONFIG.useSupabase === true);
  }

  function pick(arr) {
    if (window.RGDemoUtils && RGDemoUtils.pick) return RGDemoUtils.pick(arr);
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randInt(max) {
    if (window.RGDemoUtils && RGDemoUtils.randInt) return RGDemoUtils.randInt(max);
    return Math.floor(Math.random() * max);
  }

  function clientUsers() {
    try {
      return RGStore.read('rg_users').filter(u => u.role === 'client');
    } catch {
      return [];
    }
  }

  function pickClient() {
    const clients = clientUsers();
    if (!clients.length) return null;
    // 55% das demandas ficam com a cliente demo principal, para o fluxo
    // completo (aceitar proposta → concluir → avaliar) ser testável.
    const demo = clients.find(c => c.id === 'demo-client-1');
    if (demo && Math.random() < 0.55) return demo;
    return pick(clients);
  }

  function services() {
    return (window.RG_CONFIG && RG_CONFIG.services) || ['Reparos Gerais'];
  }

  function proServices() {
    try {
      const pros = Auth.getProfessionalAccounts();
      const set = new Set();
      pros.forEach(p => {
        const list = (p.professional && p.professional.services && p.professional.services.length)
          ? p.professional.services
          : [(p.professional && p.professional.specialty) || ''];
        list.forEach(s => s && set.add(s));
      });
      return [...set];
    } catch {
      return [];
    }
  }

  function professionals() {
    try { return Auth.getProfessionalAccounts(); } catch { return []; }
  }

  function suggestedPrice(service) {
    const p = window.RG_CONFIG && RG_CONFIG.servicePrices && RG_CONFIG.servicePrices[service];
    if (!p) return 90;
    return p.base + randInt(Math.max(1, Math.floor((p.max - p.base) * 0.4)));
  }

  function makeDemand() {
    const client = pickClient();
    if (!client) return null;
    const pool = proServices();
    const service = pick(pool.length ? pool : services());
    const neighborhood = pick(NEIGHBORHOODS);
    const street = pick(STREETS);
    const number = 50 + randInt(950);
    const date = new Date(Date.now() + (1 + randInt(5)) * 86400000);
    const desc = pick(DESCRIPTIONS[service] || DESCRIPTIONS['Reparos Gerais']);

    return {
      userId: client.id,
      service,
      date: date.toISOString().split('T')[0],
      time: pick(TIMES),
      neighborhood,
      address: `${street}, ${number} — ${neighborhood}, Santo André, SP`,
      description: desc,
      payment: 'pix',
      suggestedPrice: suggestedPrice(service)
    };
  }

  function openCount() {
    const pros = professionals();
    return RGDemands.getAll().filter(d =>
      d.status === 'open' && pros.some(p => RGDemands.matchesProfessional(d, p))
    ).length;
  }

  function trimOld() {
    const all = RGDemands.getAll();
    if (all.length <= MAX_TOTAL) return;
    const terminal = ['completed', 'rejected', 'cancelled', 'expired'];
    const removable = all
      .filter(d => terminal.includes(d.status))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    let excess = all.length - MAX_TOTAL;
    const toRemove = new Set();
    removable.forEach(d => {
      if (excess > 0) { toRemove.add(d.id); excess--; }
    });
    // se ainda sobrar excesso, remove as mais antigas abertas
    if (excess > 0) {
      all.filter(d => d.status === 'open')
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .forEach(d => { if (excess > 0) { toRemove.add(d.id); excess--; } });
    }
    if (toRemove.size) RGStore.saveCollection('bookings', all.filter(d => !toRemove.has(d.id)));
  }

  function tick() {
    if (!isDemoMode()) return;
    const last = parseInt(localStorage.getItem(LAST_KEY) || '0', 10);
    const now = Date.now();
    if (now - last < THROTTLE_MS) return;
    localStorage.setItem(LAST_KEY, String(now));

    let created = 0;
    while (openCount() < MIN_OPEN && created < MIN_OPEN) {
      const data = makeDemand();
      if (!data) break;
      RGDemands.create(data);
      created++;
    }
    if (created) trimOld();
  }

  function start() {
    if (!isDemoMode()) return;
    tick();
    if (!window.__rgDemoBotInterval) {
      window.__rgDemoBotInterval = setInterval(tick, TICK_MS);
    }
  }

  document.addEventListener('DOMContentLoaded', start);

  return { tick, makeDemand, start };
})();
