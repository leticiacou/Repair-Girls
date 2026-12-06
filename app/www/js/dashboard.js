/**
 * Dashboard da cliente — demandas, perfil e avaliações.
 * Modo demo: localStorage. Com Supabase, trocar pelas chamadas da API.
 */
(function () {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    const p = dateStr.split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dateStr;
  }

  function session() { return Auth.getSession(); }

  function priceRange(service) {
    const p = (window.RG_CONFIG && RG_CONFIG.servicePrices && RG_CONFIG.servicePrices[service]) || null;
    return p ? `R$ ${p.base} – R$ ${p.max}` : 'Consultar';
  }

  function suggestedBase(service) {
    const p = (window.RG_CONFIG && RG_CONFIG.servicePrices && RG_CONFIG.servicePrices[service]) || null;
    return p ? p.base : 0;
  }

  function statusBadge(status) {
    const cls = ['accepted', 'completed'].includes(status) ? 'status-upcoming'
      : ['rejected', 'cancelled', 'expired'].includes(status) ? 'status-cancelled'
      : 'status-upcoming';
    return `<span class="booking-status ${cls}">${RGDemands.statusLabel(status)}</span>`;
  }

  function reviewForm(d) {
    return `
      <form class="review-form" data-id="${d.id}" style="margin-top:0.8rem;">
        <div class="form-group">
          <label>Avaliar profissional</label>
          <select name="rating" required>
            <option value="5">★★★★★ (5)</option>
            <option value="4">★★★★ (4)</option>
            <option value="3">★★★ (3)</option>
            <option value="2">★★ (2)</option>
            <option value="1">★ (1)</option>
          </select>
        </div>
        <div class="form-group">
          <textarea name="comment" placeholder="Como foi o atendimento?" required></textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-sm">Enviar avaliação</button>
      </form>`;
  }

  function renderDemandCard(d) {
    let actions = '';
    if (d.status === 'proposed') {
      actions += `
        <button class="btn btn-primary btn-sm" data-respond="accept" data-id="${d.id}">Aceitar proposta</button>
        <button class="btn btn-logout btn-sm" data-respond="reject" data-id="${d.id}">Recusar</button>`;
    }
    if (['open', 'proposed', 'accepted'].includes(d.status)) {
      actions += `<button class="btn btn-logout btn-sm" data-cancel="${d.id}">Cancelar</button>`;
    }
    if (d.status === 'completed' && !d.review) {
      actions += reviewForm(d);
    }

    const proposalLine = d.status === 'proposed' && d.proposedByName
      ? `<p>🤝 Proposta de <strong>${esc(d.proposedByName)}</strong>: <strong>${RGDemands.formatMoney(d.proposedPrice)}</strong> (sugerido ${RGDemands.formatMoney(d.suggestedPrice)})</p>`
      : '';

    const acceptedLine = ['accepted', 'completed'].includes(d.status) && d.professional
      ? `<p>🤝 <strong>${esc(d.professional)}</strong> aceitou por <strong>${RGDemands.formatMoney(d.proposedPrice || d.suggestedPrice)}</strong></p>`
      : '';

    const reviewLine = d.review
      ? `<p>⭐ ${'★'.repeat(d.review.rating)}${'☆'.repeat(5 - d.review.rating)} — ${esc(d.review.comment)}</p>`
      : '';

    const proId = d.professionalId || d.acceptedBy || d.proposedBy;
    const proUser = proId ? Auth.getProfessionalById(proId) : null;
    const pixKey = proUser && proUser.professional ? proUser.professional.pixKey : '';
    const payLine = ['accepted', 'completed'].includes(d.status)
      ? `<p>💠 Pagamento simulado — Chave PIX${pixKey ? `: <strong>${esc(pixKey)}</strong>` : ' a combinar com a profissional'} · Valor: <strong>${RGDemands.formatMoney(d.proposedPrice || d.suggestedPrice)}</strong></p>`
      : '';

    return `
      <div class="booking-card">
        <div class="booking-info">
          <h4>${esc(d.service)}</h4>
          <p>📍 ${esc(d.neighborhood || 'Bairro a confirmar')} — ${esc(d.address)}</p>
          <p>📅 ${formatDate(d.date)} — ${esc(d.time)}</p>
          <p>${esc(d.description || 'Sem descrição adicional.')}</p>
          <p>💰 Sugerido: <strong>${priceRange(d.service)}</strong>${d.proposedPrice ? ` · Proposta: <strong>${RGDemands.formatMoney(d.proposedPrice)}</strong>` : ''}</p>
          ${proposalLine}
          ${acceptedLine}
          ${payLine}
          ${reviewLine}
        </div>
        <div style="display:flex;align-items:flex-start;gap:0.8rem;flex-wrap:wrap;">
          ${statusBadge(d.status)}
          <div class="demand-actions">${actions}</div>
        </div>
      </div>`;
  }

  function renderEmptyState(message) {
    return `<div class="empty-state"><div class="empty-icon">📋</div><p>${message}</p></div>`;
  }

  function renderDashboard() {
    const user = session();
    const dashboardArea = $('#dashboardArea');
    const notLoggedArea = $('#notLoggedArea');
    const profileArea = $('#profileArea');
    if (profileArea) profileArea.style.display = 'none';

    if (!user) {
      if (dashboardArea) dashboardArea.style.display = 'none';
      if (notLoggedArea) notLoggedArea.style.display = 'block';
      return;
    }
    if (dashboardArea) dashboardArea.style.display = 'block';
    if (notLoggedArea) notLoggedArea.style.display = 'none';

    const userName = $('#userName');
    if (userName) userName.textContent = user.name.split(' ')[0];

    const userAvatar = $('#userAvatar');
    if (userAvatar) {
      if (user.photo) {
        userAvatar.style.backgroundImage = `url("${user.photo}")`;
        userAvatar.textContent = '';
      } else {
        userAvatar.style.backgroundImage = 'none';
        userAvatar.textContent = user.name.charAt(0).toUpperCase();
      }
    }

    renderProfile();

    const demands = RGDemands.listForClient(user.id);
    const active = demands.filter(d => ['open', 'proposed', 'accepted'].includes(d.status));
    const past = demands.filter(d => !['open', 'proposed', 'accepted'].includes(d.status));

    const upcomingList = $('#upcomingList');
    const pastList = $('#pastList');
    if (upcomingList) {
      upcomingList.innerHTML = active.length ? active.map(renderDemandCard).join('') : renderEmptyState('Nenhuma demanda ativa. Crie um novo pedido.');
    }
    if (pastList) {
      pastList.innerHTML = past.length ? past.map(renderDemandCard).join('') : renderEmptyState('Nenhum histórico ainda.');
    }
  }

  // ===== Tabs =====
  function initTabs() {
    $$('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        $$('.tab-btn').forEach(b => b.classList.remove('active'));
        $$('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById('tab-' + tab);
        if (target) target.classList.add('active');
      });
    });
  }

  // ===== Simulação: profissional aceita o pedido automaticamente =====
  function simulateAcceptance(demandId) {
    const demand = RGDemands.getById(demandId);
    if (!demand || demand.status !== 'open') return null;
    const pros = Auth.getProfessionalAccounts();
    if (!pros.length) return null;
    const pro = pros.find(p => RGDemands.matchesProfessional(demand, p))
      || pros[Math.floor(Math.random() * pros.length)];
    const price = parseFloat(demand.suggestedPrice) || parseFloat(demand.proposedPrice) || null;

    const updated = RGDemands.save({
      ...demand,
      status: 'accepted',
      proposedPrice: price != null ? price : demand.proposedPrice,
      proposedBy: pro.id,
      proposedByName: pro.name,
      acceptedBy: pro.id,
      professionalId: pro.id,
      professional: pro.name,
      respondedAt: RGStore.nowISO()
    });

    RGStore.createNotification(
      pro.id,
      'Nova demanda aceita',
      `${demand.service} em ${demand.neighborhood || 'sua região'} — serviço confirmado com a cliente.`,
      demand.id,
      'painel-profissional.html'
    );
    RGStore.createNotification(
      demand.userId,
      'Profissional encontrada!',
      `${pro.name} aceitou seu pedido de "${demand.service}". Veja os detalhes e a chave PIX no painel.`,
      demand.id,
      'painel.html'
    );
    showToast(`${pro.name} aceitou seu pedido!`);
    return updated;
  }

  // ===== Novo pedido =====
  function initBookingForm() {
    const form = $('#newBookingForm');
    if (!form) return;
    const dateInput = $('#bookingDate');
    if (dateInput) dateInput.setAttribute('min', new Date().toISOString().split('T')[0]);

    const serviceSelect = $('#bookingService');
    const priceGroup = $('#priceEstimateGroup');
    const priceEl = $('#priceEstimate');
    if (serviceSelect) {
      serviceSelect.addEventListener('change', () => {
        const service = serviceSelect.value;
        if (service && (window.RG_CONFIG && RG_CONFIG.servicePrices && RG_CONFIG.servicePrices[service])) {
          if (priceEl) priceEl.textContent = priceRange(service);
          if (priceGroup) priceGroup.style.display = 'block';
        } else if (priceGroup) {
          priceGroup.style.display = 'none';
        }
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const user = session();
      if (!user) return;
      const service = $('#bookingService').value;
      const neighborhood = ($('#bookingNeighborhood') ? $('#bookingNeighborhood').value.trim() : '') || ($('#bookingAddress').value.split(',')[0] || 'Bairro a confirmar');
      const demand = RGDemands.create({
        userId: user.id,
        service,
        date: $('#bookingDate').value,
        time: $('#bookingTime').value,
        neighborhood,
        address: $('#bookingAddress').value,
        lat: parseFloat($('#bookingLat').value) || null,
        lng: parseFloat($('#bookingLng').value) || null,
        description: $('#bookingDesc').value,
        payment: $('#bookingPayment') ? $('#bookingPayment').value : 'pix',
        suggestedPrice: suggestedBase(service)
      });

      form.reset();
      if (priceGroup) priceGroup.style.display = 'none';
      showToast('Pedido criado! Procurando a profissional ideal…');

      // Simulação: uma profissional "aceita" o pedido em até 5 segundos,
      // igual ao comportamento do site original.
      const newDemandId = demand.id;
      const delay = 2500 + Math.random() * 2000;
      setTimeout(() => {
        if (window.RG_CONFIG && RG_CONFIG.useSupabase === true) return;
        simulateAcceptance(newDemandId);
        renderDashboard();
      }, delay);

      $$('.tab-btn').forEach(b => b.classList.remove('active'));
      $$('.tab-content').forEach(c => c.classList.remove('active'));
      const firstTab = $('.tab-btn');
      if (firstTab) firstTab.classList.add('active');
      const firstContent = $('#tab-upcoming');
      if (firstContent) firstContent.classList.add('active');
      renderDashboard();
    });
  }

  // ===== Ações de demanda =====
  function initDemandActions() {
    document.addEventListener('click', (e) => {
      const respondBtn = e.target.closest('[data-respond]');
      if (respondBtn) {
        const id = respondBtn.getAttribute('data-id');
        const accept = respondBtn.getAttribute('data-respond') === 'accept';
        const res = RGDemands.clientRespond(id, accept);
        showToast(res.ok ? (accept ? 'Proposta aceita! A profissional foi avisada.' : 'Proposta recusada.') : res.error);
        renderDashboard();
        return;
      }
      const cancelBtn = e.target.closest('[data-cancel]');
      if (cancelBtn) {
        const id = cancelBtn.getAttribute('data-cancel');
        if (!confirm('Cancelar esta demanda?')) return;
        const demand = RGDemands.getById(id);
        if (demand) RGDemands.save({ ...demand, status: 'cancelled', updatedAt: RGStore.nowISO() });
        showToast('Demanda cancelada.');
        renderDashboard();
      }
    });

    document.addEventListener('submit', (e) => {
      const form = e.target.closest('.review-form');
      if (!form) return;
      e.preventDefault();
      const id = form.getAttribute('data-id');
      const rating = form.rating.value;
      const comment = form.comment.value;
      const res = RGDemands.review(id, rating, comment);
      showToast(res.ok ? 'Avaliação enviada. Obrigada pelo feedback!' : res.error);
      renderDashboard();
    });
  }

  // ===== Perfil da cliente (mantido igual ao site) =====
  let profilePhotoData = '';

  function setAvatar(el, photo, name) {
    if (!el) return;
    if (photo) {
      el.style.backgroundImage = `url("${photo}")`;
      el.textContent = '';
    } else {
      el.style.backgroundImage = 'none';
      el.textContent = (name || '?').charAt(0).toUpperCase();
    }
  }

  function renderProfile() {
    const user = Auth.getUser();
    if (!user) return;
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    setVal('profileName', user.name);
    setVal('profileEmail', user.email);
    setVal('profilePhone', user.phone);
    setVal('profileLocation', user.location);
    setVal('profileLat', user.lat != null ? user.lat : '');
    setVal('profileLng', user.lng != null ? user.lng : '');
    setVal('profilePhotoUrl', user.photo && !String(user.photo).startsWith('data:') ? user.photo : '');
    profilePhotoData = user.photo && String(user.photo).startsWith('data:') ? user.photo : '';
    setAvatar($('#profileAvatar'), user.photo, user.name);
    const displayName = $('#profileDisplayName'); if (displayName) displayName.textContent = user.name;
    const displayEmail = $('#profileDisplayEmail'); if (displayEmail) displayEmail.textContent = user.email;
    const displayDoc = $('#profileDisplayDoc'); if (displayDoc) displayDoc.textContent = user.cpf ? 'CPF: ' + user.cpf : '';
    const memberSince = $('#profileMemberSince');
    if (memberSince && user.createdAt) memberSince.textContent = 'Cliente desde ' + new Date(user.createdAt).toLocaleDateString('pt-BR');
  }

  function fileToDataUrl(file, cb) {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      cb(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = url;
  }

  function initProfile() {
    const profileForm = $('#profileForm');
    const photoFile = $('#profilePhotoFile');
    const photoUrl = $('#profilePhotoUrl');
    if (photoFile) {
      photoFile.addEventListener('change', () => {
        const file = photoFile.files[0];
        if (!file) return;
        fileToDataUrl(file, (dataUrl) => {
          profilePhotoData = dataUrl;
          if (photoUrl) photoUrl.value = '';
          const me = Auth.getUser();
          setAvatar($('#profileAvatar'), dataUrl, me ? me.name : '');
          showToast('Foto selecionada! Não esqueça de salvar o perfil.');
        });
      });
    }
    if (photoUrl) {
      photoUrl.addEventListener('input', () => {
        const val = photoUrl.value.trim();
        if (val) {
          profilePhotoData = '';
          const me = Auth.getUser();
          setAvatar($('#profileAvatar'), val, me ? me.name : '');
        }
      });
    }
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const result = Auth.updateProfile({
          name: $('#profileName').value,
          phone: $('#profilePhone').value,
          location: $('#profileLocation').value,
          photo: profilePhotoData || ($('#profilePhotoUrl') ? $('#profilePhotoUrl').value.trim() : ''),
          lat: parseFloat($('#profileLat').value) || null,
          lng: parseFloat($('#profileLng').value) || null
        });
        showToast(result.ok ? 'Perfil atualizado com sucesso!' : (result.error || 'Não foi possível salvar.'));
        if (result.ok) renderDashboard();
      });
    }

    const profileBtn = $('#profileBtn');
    const profileBackBtn = $('#profileBackBtn');
    const profileArea = $('#profileArea');
    const dashboardArea = $('#dashboardArea');
    function showProfileView() {
      if (!profileArea) return;
      renderProfile();
      if (dashboardArea) dashboardArea.style.display = 'none';
      profileArea.style.display = 'block';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function showDashboardView() {
      if (profileArea) profileArea.style.display = 'none';
      if (dashboardArea) dashboardArea.style.display = 'block';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (profileBtn) profileBtn.addEventListener('click', showProfileView);
    if (profileBackBtn) profileBackBtn.addEventListener('click', showDashboardView);
  }

  // ===== Logout / login =====
  function initAuthButtons() {
    const logoutBtn = $('#logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        Auth.logout();
        showToast('Você saiu da sua conta.');
        setTimeout(() => { window.location.href = 'index.html'; }, 800);
      });
    }
    const panelLoginBtn = $('#panelLoginBtn');
    if (panelLoginBtn) {
      panelLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof openAuthModal === 'function') openAuthModal(false);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initBookingForm();
    initDemandActions();
    initProfile();
    initAuthButtons();
    if (window.ProBot && ProBot.run) ProBot.run();
    renderDashboard();
  });
})();
