/**
 * Painel da profissional — demandas, cursos, perfil e avisos.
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

  function stars(rating) {
    const full = Math.round(rating || 0);
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  }

  function session() { return Auth.getSession(); }
  function pro() { return session() && session().role === 'professional' ? session() : null; }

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
        if (tab === 'demands') renderDemands();
        if (tab === 'clients') renderClients();
        if (tab === 'courses') renderCourses();
        if (tab === 'profile') renderProfile();
        if (tab === 'notifications') renderNotifications();
      });
    });
  }

  // ===== Render principal =====
  function render() {
    const user = pro();
    const notLogged = $('#notLoggedArea');
    const proArea = $('#proArea');
    if (!user) {
      if (notLogged) notLogged.style.display = 'block';
      if (proArea) proArea.style.display = 'none';
      const switchBtn = $('#switchToClientBtn');
      if (switchBtn) switchBtn.style.display = Auth.isLoggedIn() ? 'inline-block' : 'none';
      return;
    }
    if (notLogged) notLogged.style.display = 'none';
    if (proArea) proArea.style.display = 'block';

    $('#proPanelName').textContent = user.name.split(' ')[0];
    setAvatar($('#proPanelAvatar'), user.photo, user.name);
    renderNotifBadge();
    renderDemands();
    renderCourses();
    renderProfile();
    renderNotifications();
    if (window.RGDemoBot && RGDemoBot.tick) RGDemoBot.tick(true);
  }

  function renderNotifBadge() {
    const user = pro();
    const badge = $('#notifBadge');
    if (!user || !badge) return;
    const count = RGStore.unreadCount(user.id);
    badge.textContent = count;
    badge.style.display = count ? 'inline-flex' : 'none';
  }

  // ===== Demandas =====
  function demandCard(d) {
    const user = pro();
    const p = user.professional || {};
    const status = RGDemands.statusLabel(d.status);
    const isMine = d.proposedBy === user.id || d.acceptedBy === user.id;
    const canAct = ['open', 'proposed'].includes(d.status) && !d.acceptedBy && (d.proposedBy == null || d.proposedBy === user.id);
    const addressShown = d.acceptedBy === user.id || d.status === 'completed';
    const place = d.neighborhood || (d.address ? d.address.split(',')[0] : 'local a confirmar');

    let actions = '';
    if (canAct) {
      actions = `
        <div class="demand-actions">
          <button class="btn btn-primary btn-sm" data-action="propose" data-id="${d.id}">Enviar contraproposta</button>
          <button class="btn btn-outline btn-sm" data-action="accept" data-id="${d.id}">Aceitar por ${RGDemands.formatMoney(d.suggestedPrice)}</button>
          <button class="btn btn-logout btn-sm" data-action="decline" data-id="${d.id}">Recusar</button>
        </div>`;
    } else if (d.status === 'proposed' && d.proposedBy === user.id) {
      actions = `<p class="form-note">Proposta de ${RGDemands.formatMoney(d.proposedPrice)} aguardando resposta da cliente.</p>`;
    } else if (d.status === 'accepted' && d.acceptedBy === user.id) {
      actions = `<button class="btn btn-primary btn-sm" data-action="complete" data-id="${d.id}">Concluir serviço</button>`;
    } else if (d.status === 'completed') {
      actions = `<p class="form-note">Serviço concluído — aguardando avaliação da cliente.</p>`;
    }

    return `
      <div class="booking-card demand-card">
        <div class="booking-info">
          <h4>${esc(d.service)}</h4>
          <p>📍 ${esc(place)}${addressShown && d.address ? ` — ${esc(d.address)}` : ''}</p>
          <p>📅 ${formatDate(d.date)} — ${esc(d.time)}</p>
          <p>${esc(d.description || 'Sem descrição adicional.')}</p>
          <p>💰 Sugerido: <strong>${RGDemands.formatMoney(d.suggestedPrice)}</strong>${d.proposedPrice ? ` · Sua proposta: <strong>${RGDemands.formatMoney(d.proposedPrice)}</strong>` : ''}</p>
          ${!addressShown ? '<p class="form-note">Endereço completo liberado após o aceite da cliente.</p>' : ''}
        </div>
        <div class="demand-side">
          <span class="booking-status status-${d.status === 'accepted' ? 'upcoming' : d.status === 'completed' ? 'completed' : d.status === 'rejected' || d.status === 'expired' || d.status === 'cancelled' ? 'cancelled' : 'upcoming'}">${status}</span>
          ${actions}
        </div>
      </div>`;
  }

  function renderDemands() {
    const user = pro();
    const box = $('#demandsList');
    if (!user || !box) return;
    const list = RGDemands.listForProfessional(user.id);
    if (!list.length) {
      box.innerHTML = `<div class="empty-state"><div class="empty-icon">🧰</div><p>Nenhuma demanda compatível no momento.</p></div>`;
      return;
    }
    box.innerHTML = list.map(demandCard).join('');
  }

  async function handleDemandAction(btn) {
    const user = pro();
    const id = btn.getAttribute('data-id');
    const action = btn.getAttribute('data-action');
    if (!user || !id) return;

    if (action === 'propose') {
      const demand = RGDemands.getById(id);
      const suggested = demand ? parseFloat(String(demand.suggestedPrice).replace(/[^\d.,]/g, '').replace(',', '.')) : '';
      const price = prompt('Informe o valor da sua contraproposta (R$):', suggested || '');
      if (price == null) return;
      const res = RGDemands.propose(id, user.id, price);
      showToast(res.ok ? 'Contraproposta enviada para a cliente.' : res.error);
    } else if (action === 'accept') {
      const res = RGDemands.acceptOriginal(id, user.id);
      showToast(res.ok ? 'Você aceitou pelo preço sugerido. Aguardando a cliente.' : res.error);
    } else if (action === 'decline') {
      if (!confirm('Recusar esta demanda? Ela sairá da sua lista.')) return;
      const res = RGDemands.decline(id, user.id);
      showToast(res.ok ? 'Demanda recusada.' : res.error);
    } else if (action === 'complete') {
      if (!confirm('Confirmar que o serviço foi concluído?')) return;
      const res = RGDemands.complete(id, user.id);
      showToast(res.ok ? 'Serviço concluído. A cliente pode avaliar agora.' : res.error);
    }
    render();
  }

  // ===== Clientes (perfis gerados pelo bot) =====
  function clientCard(c) {
    const isBot = (c.id || '').startsWith('demo-client') && c.id !== 'demo-client-1';
    const tag = isBot ? '<span class="pro-badge">bot</span>' : (c.id === 'demo-client-1' ? '<span class="pro-badge">demo</span>' : '');
    return `
      <div class="card" style="padding:1rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.6rem;">
          <h4 style="margin:0;">${esc(c.name)}</h4>
          ${tag}
        </div>
        <p class="form-note" style="margin:0.4rem 0;">${esc(c.email)}</p>
        <p class="form-note" style="margin:0.2rem 0;">📞 ${esc(c.phone || '—')}</p>
        <p class="form-note" style="margin:0.2rem 0;">🪪 CPF: ${esc(c.cpf || '—')}</p>
        <p class="form-note" style="margin:0.2rem 0;">📍 ${esc(c.location || '—')}</p>
      </div>`;
  }

  function renderClients() {
    const box = $('#clientsList');
    if (!box) return;
    const clients = RGStore.read('rg_users').filter(u => u.role === 'client');
    if (!clients.length) {
      box.innerHTML = `<div class="empty-state"><div class="empty-icon">👩</div><p>Nenhum perfil de cliente ainda. O bot cria automaticamente.</p></div>`;
      return;
    }
    box.innerHTML = clients.map(clientCard).join('');
  }

  function newDemoDemand() {
    if (!window.RGDemoBot || (!RGDemoBot.makeDemand && !RGDemoBot.makeDemandFor)) {
      showToast('Bot de simulação indisponível.');
      return;
    }
    const user = pro();
    const accounts = Auth.getProfessionalAccounts();
    const me = (user && accounts.find(a => a.id === user.id)) || accounts[0] || null;
    const data = (me && RGDemoBot.makeDemandFor) ? RGDemoBot.makeDemandFor(me) : RGDemoBot.makeDemand();
    if (!data) {
      showToast('Não foi possível gerar a demanda.');
      return;
    }
    RGDemands.create(data);
    showToast(`Nova demanda criada: ${data.service} em ${data.neighborhood} — R$ ${data.suggestedPrice}.`);
    renderClients();
    renderDemands();
  }

  // ===== Cursos =====
  function courseCard(course) {
    const user = pro();
    const owned = RGStore.hasPurchased(user.id, course.id);
    return `
      <div class="card course-card">
        <span class="pro-badge">${esc(course.level)}</span>
        <h3>${esc(course.title)}</h3>
        <p class="course-price">${RGCourses.formatPrice(course.price)} <small>· ${esc(course.duration)}</small></p>
        <p>${esc(course.description)}</p>
        <button class="btn btn-outline btn-sm" data-course-toggle="${course.id}">Ver detalhes</button>
        <div class="course-details" id="course-${course.id}" style="display:none;">
          <ul>${course.topics.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        </div>
        <button class="btn btn-primary" data-course-buy="${course.id}" ${owned ? 'disabled' : ''} style="margin-top:0.8rem;">
          ${owned ? 'Adquirido' : 'Adquirir'}
        </button>
      </div>`;
  }

  function renderCourses() {
    const box = $('#coursesList');
    if (!box) return;
    box.innerHTML = RGCourses.getAll().map(courseCard).join('');
  }

  function handleCoursesClick(btn) {
    const user = pro();
    if (!user) return;
    const buyId = btn.getAttribute('data-course-buy');
    const toggleId = btn.getAttribute('data-course-toggle');
    if (buyId) {
      const course = RGCourses.getById(buyId);
      if (!course) return;
      const res = RGCourses.purchase(user.id, course.id);
      showToast(res.ok ? `Compra simulada: ${course.title} por ${RGCourses.formatPrice(course.price)}.` : res.error);
      renderCourses();
    } else if (toggleId) {
      const el = document.getElementById('course-' + toggleId);
      if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
    }
  }

  // ===== Perfil =====
  function feedbackItem(f) {
    return `
      <div class="pro-feedback-item">
        <div class="pro-feedback-head"><strong>${esc(f.name)}</strong><span class="stars">${stars(f.rating)}</span></div>
        <p>${esc(f.text)}</p>
        <span class="pro-feedback-date">${esc(f.date || '')}</span>
      </div>`;
  }

  function renderProfile() {
    const user = pro();
    if (!user) return;
    const p = user.professional || {};
    const summary = $('#proProfileSummary');
    if (summary) {
      summary.innerHTML = `
        <div class="pro-header" style="text-align:left;">
          <img class="pro-photo-lg" src="${esc(user.photo || 'https://i.pravatar.cc/300?img=47')}" alt="Foto de ${esc(user.name)}" />
          <h2>${esc(user.name)}</h2>
          <span class="pro-badge">${esc(p.specialty || 'Profissional')}</span>
          <div class="pro-rating-line"><span class="stars">${stars(p.rating)}</span><strong>${(p.rating || 0).toFixed(1)}</strong><span class="pro-reviews">(${p.reviewCount || 0} avaliações)</span></div>
        </div>
        <div class="pro-stats">
          <div class="pro-stat"><div class="num">${p.servicesDone || 0}</div><div class="lbl">serviços realizados</div></div>
          <div class="pro-stat"><div class="num">${p.experienceYears || 0}</div><div class="lbl">anos de experiência</div></div>
          <div class="pro-stat"><div class="num">${esc((p.serviceArea || user.location || '').split('—')[0].trim() || '—')}</div><div class="lbl">base</div></div>
        </div>
        ${p.availability ? `<p class="pro-zone-line">🕒 ${esc(p.availability)}</p>` : ''}
        ${p.pixKey ? `<p class="pro-zone-line">💠 Chave PIX: <strong>${esc(p.pixKey)}</strong></p>` : ''}
        <div class="pro-feedback"><h3>Feedbacks das clientes</h3>${(p.feedbacks || []).map(feedbackItem).join('') || '<p class="pro-none">Ainda sem avaliações.</p>'}</div>`;
    }

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v == null ? '' : v; };
    setVal('proName', user.name);
    setVal('proLocation', user.location);
    setVal('proPhotoUrl', user.photo && !String(user.photo).startsWith('data:') ? user.photo : '');
    setVal('proServiceArea', p.serviceArea);
    setVal('proNeighborhoods', (p.neighborhoods || []).join(', '));
    setVal('proExperience', p.experienceYears);
    setVal('proAvailability', p.availability);
    setVal('proPixKey', p.pixKey);

    const specSelect = document.getElementById('proSpecialty');
    if (specSelect && !specSelect.options.length) {
      const services = (window.RG_CONFIG && RG_CONFIG.services) || [];
      specSelect.innerHTML = '<option value="">Selecione...</option>' + services.map(s => `<option value="${s}">${s}</option>`).join('');
    }
    setVal('proSpecialty', p.specialty);
  }

  function fileToDataUrlPro(file, cb) {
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

  function initProfileForm() {
    const form = document.getElementById('proProfileForm');
    if (!form || form.dataset.bound) return;
    form.dataset.bound = '1';
    let photoData = '';

    const photoFile = document.getElementById('proPhotoFile');
    if (photoFile) {
      photoFile.addEventListener('change', () => {
        const file = photoFile.files[0];
        if (!file) return;
        fileToDataUrlPro(file, (dataUrl) => { photoData = dataUrl; });
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const user = pro();
      if (!user) return;
      const photoUrl = document.getElementById('proPhotoUrl').value.trim();
      const current = user.professional || {};
      const specialty = document.getElementById('proSpecialty').value || current.specialty;
      const res = Auth.updateProfile({
        name: document.getElementById('proName').value,
        location: document.getElementById('proLocation').value,
        photo: photoData || photoUrl || user.photo,
        professional: {
          specialty,
          services: [specialty],
          serviceArea: document.getElementById('proServiceArea').value,
          neighborhoods: document.getElementById('proNeighborhoods').value.split(',').map(s => s.trim()).filter(Boolean),
          experienceYears: document.getElementById('proExperience').value,
          availability: document.getElementById('proAvailability').value,
          pixKey: document.getElementById('proPixKey').value.trim()
        }
      });
      showToast(res.ok ? 'Perfil atualizado!' : res.error);
      if (res.ok) render();
    });
  }

  // ===== Notificações =====
  function renderNotifications() {
    const user = pro();
    const box = $('#notificationsList');
    if (!user || !box) return;
    const items = RGStore.getNotifications(user.id);
    if (!items.length) {
      box.innerHTML = '<p class="form-note">Nenhum aviso por aqui ainda.</p>';
      return;
    }
    box.innerHTML = items.map(n => `
      <div class="notification-item ${n.read ? '' : 'unread'}">
        <strong>${esc(n.title)}</strong>
        <p>${esc(n.message)}</p>
        <span class="pro-feedback-date">${new Date(n.createdAt).toLocaleString('pt-BR')}</span>
      </div>`).join('');
  }

  function initNotifications() {
    const btn = $('#markAllReadBtn');
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        const user = pro();
        if (!user) return;
        RGStore.markAllRead(user.id);
        renderNotifBadge();
        renderNotifications();
      });
    }
  }

  // ===== Eventos =====
  function initEvents() {
    const demandsList = $('#demandsList');
    if (demandsList) {
      demandsList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (btn) handleDemandAction(btn);
      });
    }
    const newDemandBtn = $('#newDemoDemandBtn');
    if (newDemandBtn && !newDemandBtn.dataset.bound) {
      newDemandBtn.dataset.bound = '1';
      newDemandBtn.addEventListener('click', newDemoDemand);
    }
    const coursesList = $('#coursesList');
    if (coursesList) {
      coursesList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-course-buy], [data-course-toggle]');
        if (btn) handleCoursesClick(btn);
      });
    }
    const loginBtn = $('#panelLoginBtn');
    if (loginBtn) loginBtn.addEventListener('click', (e) => { e.preventDefault(); openAuthModal(false); });
    const switchBtn = $('#switchToClientBtn');
    if (switchBtn) switchBtn.addEventListener('click', () => { Auth.logout(); openAuthModal(false); });
    const logoutBtn = $('#logoutProBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => { Auth.logout(); showToast('Você saiu da conta.'); setTimeout(() => { window.location.href = 'index.html'; }, 700); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initEvents();
    initProfileForm();
    initNotifications();
    render();
  });
})();
