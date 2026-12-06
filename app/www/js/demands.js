/**
 * Demandas — pedidos de reparo com fluxo de proposta entre cliente e profissional.
 * No modo demo usa localStorage['rg_bookings']; no Supabase vira a tabela demands.
 */
const RGDemands = (() => {
  const STATUS_LABEL = {
    open: 'Nova',
    proposed: 'Proposta enviada',
    accepted: 'Aceita',
    rejected: 'Recusada',
    completed: 'Concluída',
    cancelled: 'Cancelada',
    expired: 'Expirada'
  };

  function getAll() {
    const items = RGStore.getCollection('bookings').map(normalize);
    // Migração: demandas antigas (ex.: vindas do sync) podem não ter id —
    // sem ele nenhuma ação funciona ("Demanda não encontrada").
    if (items.some(d => d.id == null)) {
      items.forEach(d => { if (d.id == null) d.id = RGStore.uid('bk'); });
      saveAll(items);
    }
    return items;
  }

  function saveAll(items) {
    RGStore.saveCollection('bookings', items);
  }

  function normalize(d = {}) {
    return {
      id: d.id,
      userId: d.userId || '',
      service: d.service || '',
      date: d.date || '',
      time: d.time || '',
      neighborhood: d.neighborhood || '',
      address: d.address || '',
      lat: d.lat != null ? d.lat : null,
      lng: d.lng != null ? d.lng : null,
      description: d.description || '',
      payment: d.payment || 'pix',
      suggestedPrice: d.suggestedPrice || d.price || '',
      proposedPrice: d.proposedPrice != null ? d.proposedPrice : null,
      proposedBy: d.proposedBy || null,
      proposedByName: d.proposedByName || '',
      acceptedBy: d.acceptedBy || null,
      declinedBy: Array.isArray(d.declinedBy) ? d.declinedBy : [],
      status: d.status || 'open',
      demo: !!d.demo,
      professional: d.professional || '',
      professionalId: d.professionalId || null,
      review: d.review || null,
      createdAt: d.createdAt || RGStore.nowISO(),
      updatedAt: d.updatedAt || RGStore.nowISO(),
      respondedAt: d.respondedAt || null,
      completedAt: d.completedAt || null
    };
  }

  function getById(id) {
    return getAll().find(d => d.id === id) || null;
  }

  function save(demand) {
    const items = getAll();
    const idx = items.findIndex(d => d.id === demand.id);
    const normalized = normalize(demand);
    if (idx === -1) items.push(normalized); else items[idx] = normalized;
    saveAll(items);
    return normalized;
  }

  function create(data) {
    const demand = normalize({
      ...data,
      status: 'open',
      createdAt: RGStore.nowISO(),
      updatedAt: RGStore.nowISO()
    });
    save(demand);
    if (window.ProBot && ProBot.onDemandCreated) ProBot.onDemandCreated(demand);
    return demand;
  }

  function listForClient(userId) {
    return getAll().filter(d => d.userId === userId);
  }

  function listForProfessional(proUserId) {
    const pro = Auth.getProfessionalById(proUserId);
    if (!pro) return [];
    return getAll().filter(d => {
      if (d.acceptedBy === proUserId || d.proposedBy === proUserId) return true;
      if (d.declinedBy.includes(proUserId)) return false;
      if (d.status === 'proposed' && d.proposedBy && d.proposedBy !== proUserId) return false;
      if (['open', 'proposed'].includes(d.status) && (d.demo || matchesProfessional(d, pro))) return true;
      return false;
    });
  }

  function normText(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  }

  function tokens(s) {
    return normText(s).split(/[^a-z0-9]+/).filter(t => t.length > 2);
  }

  function areaMatch(demand, pro) {
    const p = pro.professional || {};
    const proArea = [pro.location, p.serviceArea, ...(p.neighborhoods || [])].map(normText).filter(Boolean).join(' ');
    const demandLoc = [demand.neighborhood, demand.address].map(normText).filter(Boolean).join(' ');
    if (!proArea || !demandLoc) return true;

    const proTokens = new Set(tokens(proArea));
    const demandTokens = tokens(demandLoc);
    if (!demandTokens.length) return true;

    return demandTokens.some(t => {
      if (proTokens.has(t)) return true;
      for (const pt of proTokens) {
        if (pt.includes(t) || t.includes(pt)) return true;
      }
      return false;
    });
  }

  function serviceMatch(demand, pro) {
    const p = pro.professional || {};
    const services = (p.services && p.services.length ? p.services : [p.specialty]).map(normText);
    const service = normText(demand.service);
    return services.includes(service) || normText(p.specialty) === service;
  }

  function matchesProfessional(demand, pro) {
    return serviceMatch(demand, pro) && areaMatch(demand, pro);
  }

  function propose(demandId, proUserId, price) {
    const pro = Auth.getProfessionalById(proUserId);
    const demand = getById(demandId);
    if (!pro || !demand) return { ok: false, error: 'Demanda ou profissional não encontrada.' };
    if (!['open', 'proposed'].includes(demand.status)) return { ok: false, error: 'Esta demanda não aceita mais propostas.' };
    if (demand.acceptedBy) return { ok: false, error: 'Demanda já aceita por outra profissional.' };
    if (demand.proposedBy && demand.proposedBy !== proUserId) return { ok: false, error: 'Esta demanda já está em negociação com outra profissional.' };
    if (!demand.demo && !matchesProfessional(demand, pro) && demand.proposedBy !== proUserId && demand.acceptedBy !== proUserId) {
      return { ok: false, error: 'Esta demanda não é compatível com sua área de atuação/atendimento.' };
    }
    const value = parseFloat(String(price).replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!value || value <= 0) return { ok: false, error: 'Informe um preço válido para a contraproposta.' };

    const updated = save({
      ...demand,
      status: 'proposed',
      proposedPrice: value,
      proposedBy: proUserId,
      proposedByName: pro.name,
      professionalId: proUserId,
      professional: pro.name,
      respondedAt: RGStore.nowISO()
    });

    RGStore.createNotification(
      demand.userId,
      'Nova proposta de serviço',
      `${pro.name} propôs ${formatMoney(value)} para "${demand.service}".`,
      demand.id,
      'painel.html'
    );
    return { ok: true, demand: updated };
  }

  function acceptOriginal(demandId, proUserId) {
    const pro = Auth.getProfessionalById(proUserId);
    const demand = getById(demandId);
    if (!pro || !demand) return { ok: false, error: 'Demanda ou profissional não encontrada.' };
    if (!['open', 'proposed'].includes(demand.status)) return { ok: false, error: 'Esta demanda não aceita mais propostas.' };
    if (demand.acceptedBy) return { ok: false, error: 'Demanda já aceita por outra profissional.' };
    if (demand.proposedBy && demand.proposedBy !== proUserId) return { ok: false, error: 'Esta demanda já está em negociação com outra profissional.' };
    if (!demand.demo && !matchesProfessional(demand, pro)) {
      return { ok: false, error: 'Esta demanda não é compatível com sua área de atuação/atendimento.' };
    }

    // Aceite direto: a demanda já nasce aceita, sem precisar da cliente aprovar.
    const price = parseFloat(demand.suggestedPrice) || demand.proposedPrice || null;
    const updated = save({
      ...demand,
      status: 'accepted',
      acceptedBy: proUserId,
      proposedBy: proUserId,
      proposedByName: pro.name,
      proposedPrice: price,
      professionalId: proUserId,
      professional: pro.name,
      respondedAt: RGStore.nowISO()
    });

    RGStore.createNotification(
      demand.userId,
      'Profissional encontrada!',
      `${pro.name} aceitou seu pedido de "${demand.service}" por ${formatMoney(price)}.`,
      demand.id,
      'painel.html'
    );
    return { ok: true, demand: updated };
  }

  function decline(demandId, proUserId) {
    const demand = getById(demandId);
    const pro = Auth.getProfessionalById(proUserId);
    if (!demand || !pro) return { ok: false, error: 'Demanda ou profissional não encontrada.' };
    const declinedBy = Array.from(new Set([...(demand.declinedBy || []), proUserId]));
    let next = { ...demand, declinedBy };
    if (demand.proposedBy === proUserId) {
      next = { ...next, status: 'open', proposedPrice: null, proposedBy: null, proposedByName: '', professionalId: null, professional: '' };
    }
    save(next);
    return { ok: true, demand: getById(demandId) };
  }

  function clientRespond(demandId, accept) {
    const session = Auth.getSession();
    const demand = getById(demandId);
    if (!session || !demand || demand.userId !== session.id) return { ok: false, error: 'Demanda não encontrada.' };
    if (demand.status !== 'proposed' || !demand.proposedBy) return { ok: false, error: 'Não há proposta pendente.' };

    if (accept) {
      const updated = save({
        ...demand,
        status: 'accepted',
        acceptedBy: demand.proposedBy,
        professionalId: demand.proposedBy,
        respondedAt: RGStore.nowISO()
      });
      RGStore.createNotification(
        demand.proposedBy,
        'Proposta aceita pela cliente',
        `A cliente aceitou sua proposta de ${formatMoney(demand.proposedPrice)} para "${demand.service}". Endereço liberado no app.`,
        demand.id,
        'painel-profissional.html'
      );
      return { ok: true, demand: updated };
    }

    const updated = save({
      ...demand,
      status: 'rejected',
      respondedAt: RGStore.nowISO()
    });
    if (demand.proposedBy) {
      RGStore.createNotification(
        demand.proposedBy,
        'Proposta recusada pela cliente',
        `A cliente recusou sua proposta para "${demand.service}".`,
        demand.id,
        'painel-profissional.html'
      );
    }
    return { ok: true, demand: updated };
  }

  function complete(demandId, proUserId) {
    const demand = getById(demandId);
    if (!demand) return { ok: false, error: 'Demanda não encontrada.' };
    if (demand.status !== 'accepted') return { ok: false, error: 'Somente demandas aceitas podem ser concluídas.' };
    if (demand.acceptedBy !== proUserId && demand.proposedBy !== proUserId) {
      return { ok: false, error: 'Somente a profissional responsável pode concluir.' };
    }
    const updated = save({ ...demand, status: 'completed', completedAt: RGStore.nowISO() });
    RGStore.createNotification(
      demand.userId,
      'Serviço concluído',
      `O serviço "${demand.service}" foi marcado como concluído. Avalie a profissional no painel.`,
      demand.id,
      'painel.html'
    );
    return { ok: true, demand: updated };
  }

  function review(demandId, rating, comment) {
    const session = Auth.getSession();
    const demand = getById(demandId);
    if (!session || !demand || demand.userId !== session.id) return { ok: false, error: 'Demanda não encontrada.' };
    if (demand.status !== 'completed') return { ok: false, error: 'Só é possível avaliar demandas concluídas.' };
    if (demand.review) return { ok: false, error: 'Esta demanda já foi avaliada.' };

    const proUserId = demand.acceptedBy || demand.proposedBy;
    const stars = Math.min(5, Math.max(1, parseInt(rating, 10) || 5));
    const updated = save({
      ...demand,
      review: { rating: stars, comment: (comment || '').trim(), createdAt: RGStore.nowISO() }
    });

    if (proUserId) addProfessionalReview(proUserId, session.name, stars, updated.review.comment);
    return { ok: true, demand: updated };
  }

  function addProfessionalReview(proUserId, clientName, rating, comment) {
    const users = RGStore.read('rg_users');
    const idx = users.findIndex(u => u.id === proUserId && u.professional);
    if (idx === -1) return;
    const p = users[idx].professional;
    const servicesDone = (p.servicesDone || 0) + 1;
    const reviewCount = (p.reviewCount || 0) + 1;
    const total = (p.rating || 0) * (p.reviewCount || 0) + rating;
    p.servicesDone = servicesDone;
    p.reviewCount = reviewCount;
    p.rating = Math.round((total / reviewCount) * 10) / 10;
    p.feedbacks = p.feedbacks || [];
    p.feedbacks.unshift({
      name: clientName || 'Cliente',
      rating,
      text: comment || 'Serviço concluído com sucesso.',
      date: new Date().toLocaleDateString('pt-BR')
    });
    users[idx].professional = p;
    RGStore.write('rg_users', users);
    const sess = Auth.getSession();
    if (sess && sess.id === proUserId) Auth.updateProfile({ professional: p });
  }

  function formatMoney(value) {
    const n = parseFloat(value);
    if (!n || isNaN(n)) return 'a combinar';
    return 'R$ ' + n.toFixed(2).replace('.', ',');
  }

  function statusLabel(status) {
    return STATUS_LABEL[status] || status;
  }

  return {
    STATUS_LABEL,
    getAll,
    getById,
    create,
    listForClient,
    listForProfessional,
    matchesProfessional,
    propose,
    acceptOriginal,
    decline,
    clientRespond,
    complete,
    review,
    formatMoney,
    statusLabel
  };
})();
