/**
 * DemoBot — simula clientes para a apresentação do app.
 *
 * Fluxo automático (roda sozinho, sem ninguém operando):
 *  1. Para CADA profissional cadastrada, o bot mantém propostas de
 *     serviço abertas — sempre da categoria/área dela;
 *  2. A profissional ajusta o valor e envia a contraproposta;
 *  3. ~5s depois, o bot-cliente aceita automaticamente → status "aceita";
 *  4. O serviço é concluído e o bot-cliente avalia com estrelas.
 */
const RGDemoBot = (() => {
  const LAST_KEY = 'rg_demo_bot_last';
  const MIN_PER_PRO = 4;
  const MIN_CLIENTS = 14;
  const MAX_TOTAL = 80;
  const THROTTLE_MS = 3 * 1000;
  const MIN_TICK = 4 * 1000;
  const MAX_TICK = 7 * 1000;

  const NEIGHBORHOODS = ['Centro', 'Campestre', 'Utinga'];
  const SHOWCASE_SERVICE = 'Reparos Gerais';
  const SHOWCASE_COUNT = 12;
  const SHOWCASE_AREAS = [
    'Centro', 'Campestre', 'Utinga', 'Paraíso', 'Alto da Boa Vista',
    'Santa Maria', 'Jardim América', 'Vila Alzira', 'Parque Jaçatuba', 'Campina'
  ];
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
  const REVIEW_COMMENTS = [
    'Profissional pontual e caprichosa. Super recomendo!',
    'Resolveu rápido e explicou tudo direitinho.',
    'Atendimento excelente, voltaria a chamar com certeza.',
    'Chegou no horário, serviço impecável.',
    'Muito educada e o trabalho ficou perfeito.',
    'Demorou um pouco mais que o combinado, mas o resultado valeu a pena.'
  ];

  // ===== Utilitários =====
  // DESATIVADO: o bot de simulação foi removido a pedido — o app agora
  // funciona de forma orgânica, só com dados criados pelos próprios
  // usuários. Mantido o arquivo para referência, mas tick()/start()
  // viram no-op.
  function isDemoMode() {
    return false;
  }

  function rand(max) { return Math.floor(Math.random() * max); }
  function pick(arr) { return arr[rand(arr.length)]; }
  function chance(p) { return Math.random() < p; }

  function clientUsers() {
    try {
      return RGStore.read('rg_users').filter(u => u.role === 'client');
    } catch {
      return [];
    }
  }

  function userById(id) {
    try {
      return RGStore.read('rg_users').find(u => u.id === id) || null;
    } catch {
      return null;
    }
  }

  function professionals() {
    try { return Auth.getProfessionalAccounts(); } catch { return []; }
  }

  function services() {
    return (window.RG_CONFIG && RG_CONFIG.services) || ['Reparos Gerais'];
  }

  function suggestedPrice(service) {
    const p = window.RG_CONFIG && RG_CONFIG.servicePrices && RG_CONFIG.servicePrices[service];
    if (!p) return 90;
    return p.base + rand(Math.max(1, Math.floor((p.max - p.base) * 0.4)));
  }

  // Executa fn fingindo que a sessão é do cliente dono da demanda.
  // Necessário porque review()/clientRespond() validam o usuário logado.
  function withClientSession(client, fn) {
    const KEY = 'rg_session';
    const prev = localStorage.getItem(KEY);
    localStorage.setItem(KEY, JSON.stringify({ id: client.id, name: client.name, role: 'client' }));
    try {
      return fn();
    } finally {
      if (prev == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, prev);
    }
  }

  // ===== Perfis de clientes gerados pelo bot =====
  function ensureBotClients() {
    if (!window.RGDemoUtils || !RGDemoUtils.makeFakeClient) return;
    const users = RGStore.read('rg_users');
    const emails = new Set(users.map(u => u.email));
    let count = users.filter(u => u.role === 'client').length;
    let guard = 0;
    while (count < MIN_CLIENTS && guard < 30) {
      guard++;
      const c = RGDemoUtils.makeFakeClient();
      if (emails.has(c.email)) continue;
      emails.add(c.email);
      users.push(c);
      count++;
    }
    RGStore.write('rg_users', users);
  }

  // ===== 1. Propostas do bot-cliente (só da categoria da profissional) =====
  function pickClient() {
    const clients = clientUsers();
    if (!clients.length) return null;
    const demo = clients.find(c => c.id === 'demo-client-1');
    if (demo && chance(0.55)) return demo;
    return pick(clients);
  }

  function proServiceList(pro) {
    const p = pro.professional || {};
    const list = (p.services && p.services.length ? p.services : [p.specialty]).filter(Boolean);
    return list.length ? list : services();
  }

  function proAreas(pro) {
    const p = pro.professional || {};
    if (p.neighborhoods && p.neighborhoods.length) return p.neighborhoods;
    const parts = (p.serviceArea || pro.location || '')
      .split(/[—\-–,;]/).map(s => s.trim()).filter(Boolean);
    return parts.length ? parts : NEIGHBORHOODS;
  }

  // Gera UMA proposta para UMA profissional — sempre da categoria dela.
  function makeDemandFor(pro) {
    const client = pickClient();
    if (!client || !pro) return null;
    const service = pick(proServiceList(pro));
    const neighborhood = pick(proAreas(pro));
    const street = pick(STREETS);
    const date = new Date(Date.now() + (1 + rand(5)) * 86400000);
    const city = pro.location || 'Santo André, SP';
    return {
      userId: client.id,
      service,
      date: date.toISOString().split('T')[0],
      time: pick(TIMES),
      neighborhood,
      address: `${street}, ${50 + rand(950)} — ${neighborhood}, ${city}`,
      description: pick(DESCRIPTIONS[service] || DESCRIPTIONS['Reparos Gerais']),
      payment: 'pix',
      suggestedPrice: suggestedPrice(service),
      demo: true
    };
  }

  function makeDemand() {
    const pros = professionals();
    if (!pros.length) return null;
    return makeDemandFor(pick(pros));
  }

  function matchingOpenCount(pro) {
    return RGDemands.getAll().filter(d =>
      d.demo && d.status === 'open' && RGDemands.matchesProfessional(d, pro)
    ).length;
  }

  // Mantém SHOWCASE_COUNT demandas abertas de "Reparos Gerais" em
  // Santo André — visíveis para qualquer profissional, sem filtro de
  // categoria, para a fila de demonstração nunca ficar vazia.
  function ensureShowcaseDemands() {
    const open = RGDemands.getAll().filter(d =>
      d.demo && d.status === 'open' && d.service === SHOWCASE_SERVICE
    ).length;
    let guard = 0;
    while (open + guard < SHOWCASE_COUNT && guard < SHOWCASE_COUNT) {
      const client = pickClient();
      if (!client) break;
      const neighborhood = pick(SHOWCASE_AREAS);
      const street = pick(STREETS);
      const date = new Date(Date.now() + (1 + rand(5)) * 86400000);
      RGDemands.create({
        userId: client.id,
        service: SHOWCASE_SERVICE,
        date: date.toISOString().split('T')[0],
        time: pick(TIMES),
        neighborhood,
        address: `${street}, ${50 + rand(950)} — ${neighborhood}, Santo André, SP`,
        description: pick(DESCRIPTIONS[SHOWCASE_SERVICE]),
        payment: 'pix',
        suggestedPrice: suggestedPrice(SHOWCASE_SERVICE),
        demo: true
      });
      guard++;
    }
  }

  // Mantém pelo menos MIN_PER_PRO propostas abertas para CADA profissional.
  function ensureOpenDemands() {
    ensureShowcaseDemands();
    let created = 0;
    professionals().forEach(pro => {
      let guard = 0;
      while (matchingOpenCount(pro) < MIN_PER_PRO && guard < MIN_PER_PRO && created < 20) {
        guard++;
        created++;
        const data = makeDemandFor(pro);
        if (!data) break;
        RGDemands.create(data);
      }
    });
    return created;
  }

  // ===== 2. Ações do ciclo de vida =====
  function matchingPros(demand) {
    return professionals().filter(p => RGDemands.matchesProfessional(demand, p));
  }

  function actAsProfessional(demand) {
    const pros = matchingPros(demand).filter(p =>
      !demand.declinedBy.includes(p.id) &&
      demand.proposedBy !== p.id &&
      demand.acceptedBy !== p.id
    );
    if (!pros.length) return false;
    const pro = pick(pros);
    const roll = Math.random();
    if (roll < 0.5) {
      const base = parseFloat(demand.suggestedPrice) || 100;
      const price = Math.round(base * (0.9 + Math.random() * 0.5) * 100) / 100;
      return !!RGDemands.propose(demand.id, pro.id, price).ok;
    }
    if (roll < 0.8) return !!RGDemands.acceptOriginal(demand.id, pro.id).ok;
    return !!RGDemands.decline(demand.id, pro.id).ok;
  }

  function actAsClient(demand) {
    const client = userById(demand.userId);
    if (!client) return false;
    // O bot só age em demandas fake (demo). Demandas de clientes reais
    // ficam para a própria cliente responder no painel dela.
    if (!demand.demo) return false;
    const isBotClient = (client.id || '').startsWith('demo-client');
    return withClientSession(client, () => {
      if (demand.status === 'proposed' && demand.proposedBy && isBotClient) {
        // Bot-cliente responde à contraproposta: aceita na maioria das
        // vezes, mas também recusa — a profissional vê os dois desfechos.
        return !!RGDemands.clientRespond(demand.id, chance(0.75)).ok;
      }
      if (demand.status === 'accepted' && isBotClient) {
        const proId = demand.acceptedBy || demand.proposedBy;
        if (proId) return !!RGDemands.complete(demand.id, proId).ok;
      }
      if (demand.status === 'completed' && !demand.review && isBotClient) {
        const rating = 4 + rand(2);
        const comment = pick(REVIEW_COMMENTS);
        return !!RGDemands.review(demand.id, rating, comment).ok;
      }
      return false;
    });
  }

  function lifecycleAction() {
    // O bot só movimenta as demandas fake dele — nunca as reais.
    const all = RGDemands.getAll().filter(d => d.demo);
    // Prioridade: concluir e avaliar o que já está encaminhado
    const completable = all.filter(d => d.status === 'accepted');
    const reviewable = all.filter(d => d.status === 'completed' && !d.review);
    const respondable = all.filter(d => d.status === 'proposed' && d.proposedBy);

    const buckets = [
      { list: completable, weight: 3 },
      { list: reviewable, weight: 2 },
      { list: respondable, weight: 3 }
    ].filter(b => b.list.length);
    if (!buckets.length) return false;

    const totalWeight = buckets.reduce((s, b) => s + b.weight, 0);
    let roll = Math.random() * totalWeight;
    let chosen = buckets[0];
    for (const b of buckets) {
      roll -= b.weight;
      if (roll <= 0) { chosen = b; break; }
    }

    const demand = pick(chosen.list);
    const fresh = RGDemands.getById(demand.id);
    if (!fresh) return false;

    // Demandas abertas ficam na fila para a profissional agir manualmente
    if (fresh.status === 'open') return false;
    if (fresh.status === 'proposed' && fresh.proposedBy && chance(0.25)) {
      // a mesma profissional atualiza a contraproposta (muda o valor)
      const base = parseFloat(fresh.suggestedPrice) || 100;
      const price = Math.round(base * (0.85 + Math.random() * 0.6) * 100) / 100;
      return !!RGDemands.propose(fresh.id, fresh.proposedBy, price).ok;
    }
    return actAsClient(fresh);
  }

  function trimOld() {
    // Só remove demandas fake do bot — demandas reais nunca são apagadas.
    const all = RGDemands.getAll();
    const demoItems = all.filter(d => d.demo);
    if (demoItems.length <= MAX_TOTAL) return;
    const terminal = ['completed', 'rejected', 'cancelled', 'expired'];
    const removable = demoItems
      .filter(d => terminal.includes(d.status))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    let excess = demoItems.length - MAX_TOTAL;
    const toRemove = new Set();
    removable.forEach(d => {
      if (excess > 0) { toRemove.add(d.id); excess--; }
    });
    if (excess > 0) {
      demoItems.filter(d => d.status === 'open')
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .forEach(d => { if (excess > 0) { toRemove.add(d.id); excess--; } });
    }
    if (toRemove.size) {
      RGStore.saveCollection('bookings', all.filter(d => !toRemove.has(d.id)));
    }
  }

  function tick(force) {
    if (!isDemoMode()) return;
    const last = parseInt(localStorage.getItem(LAST_KEY) || '0', 10);
    const nowTs = Date.now();
    if (!force && nowTs - last < THROTTLE_MS) return;
    localStorage.setItem(LAST_KEY, String(nowTs));

    ensureBotClients();
    ensureOpenDemands();
    trimOld();
    if (force) return;
    // 1 a 2 ações do ciclo de vida por ciclo, para a simulação parecer natural
    const actions = 1 + rand(2);
    for (let i = 0; i < actions; i++) lifecycleAction();
  }

  // Aceite rápido: o bot-cliente aprova a contraproposta da profissional
  // ~5s depois que ela envia o novo valor — o ciclo fecha sozinho.
  function fastAcceptTick() {
    const pending = RGDemands.getAll().find(d => d.demo && d.status === 'proposed' && d.proposedBy);
    if (pending) actAsClient(pending);
  }

  function scheduleNext() {
    setTimeout(() => {
      tick();
      scheduleNext();
    }, MIN_TICK + rand(MAX_TICK - MIN_TICK));
  }

  function start() {
    if (!isDemoMode()) return;
    tick();
    if (!window.__rgDemoBotTimer) {
      window.__rgDemoBotTimer = true;
      scheduleNext();
      setInterval(fastAcceptTick, 5000);
    }
  }

  document.addEventListener('DOMContentLoaded', start);

  return { tick, makeDemand, makeDemandFor, start };
})();
