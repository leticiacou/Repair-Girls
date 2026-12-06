/**
 * Auth module — JS puro, localStorage como "banco de dados" no modo demo.
 * Quando o Supabase for configurado, este módulo pode ser substituído
 * por uma versão que usa supabase.auth + tabela profiles.
 */
const Auth = (() => {
  const USERS_KEY = 'rg_users';
  const SESSION_KEY = 'rg_session';

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function normalizeProfessional(p = {}) {
    return {
      specialty: p.specialty || '',
      services: Array.isArray(p.services) && p.services.length ? p.services : (p.specialty ? [p.specialty] : []),
      serviceArea: p.serviceArea || '',
      neighborhoods: Array.isArray(p.neighborhoods) ? p.neighborhoods : [],
      experienceYears: p.experienceYears != null ? parseInt(p.experienceYears, 10) || 0 : 0,
      servicesDone: p.servicesDone != null ? parseInt(p.servicesDone, 10) || 0 : 0,
      rating: p.rating != null ? parseFloat(p.rating) || 0 : 0,
      reviewCount: p.reviewCount != null ? parseInt(p.reviewCount, 10) || 0 : 0,
      feedbacks: Array.isArray(p.feedbacks) ? p.feedbacks : [],
      availability: p.availability || '',
      pixKey: p.pixKey || ''
    };
  }

  function buildSession(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      cpf: user.cpf || '',
      location: user.location || '',
      photo: user.photo || '',
      lat: user.lat != null ? user.lat : null,
      lng: user.lng != null ? user.lng : null,
      role: user.role === 'professional' ? 'professional' : 'client',
      declaration: !!user.declaration,
      professional: user.professional ? normalizeProfessional(user.professional) : null,
      createdAt: user.createdAt
    };
  }

  function register(name, email, password, extra = {}) {
    const users = getUsers();
    const emailLower = email.toLowerCase().trim();
    const role = extra.role === 'professional' ? 'professional' : 'client';

    if (!extra.declaration) {
      return { ok: false, error: 'É necessário confirmar a declaração para criar a conta.' };
    }
    if (users.find(u => u.email === emailLower)) {
      return { ok: false, error: 'Já existe uma conta com este e-mail.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'A senha deve ter pelo menos 6 caracteres.' };
    }

    let professional = null;
    if (role === 'professional') {
      const photo = (extra.photoData || extra.photo || '').trim();
      const specialty = (extra.specialty || '').trim();
      const serviceArea = (extra.serviceArea || extra.location || '').trim();
      if (!photo) return { ok: false, error: 'A profissional precisa enviar uma foto de perfil.' };
      if (!specialty) return { ok: false, error: 'Escolha a área de atuação da profissional.' };
      if (!serviceArea) return { ok: false, error: 'Informe a área de atendimento (cidade/bairros).' };

      const neighborhoods = (extra.neighborhoods || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      professional = normalizeProfessional({
        specialty,
        services: extra.services || [specialty],
        serviceArea,
        neighborhoods,
        experienceYears: extra.experienceYears,
        availability: extra.availability || '',
        pixKey: (extra.pixKey || '').trim(),
        rating: 5.0,
        reviewCount: 0,
        servicesDone: 0,
        feedbacks: []
      });
    }

    const user = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name.trim(),
      email: emailLower,
      password,
      phone: role === 'professional' ? '' : (extra.phone || '').trim(),
      location: (extra.location || extra.serviceArea || '').trim(),
      photo: role === 'professional' ? (extra.photoData || extra.photo || '') : (extra.photo || ''),
      lat: extra.lat != null ? parseFloat(extra.lat) : null,
      lng: extra.lng != null ? parseFloat(extra.lng) : null,
      role,
      declaration: true,
      professional,
      createdAt: new Date().toISOString()
    };

    users.push(user);
    saveUsers(users);

    const session = buildSession(user);
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, user: session };
  }

  function login(email, password) {
    const users = getUsers();
    const emailLower = email.toLowerCase().trim();
    const user = users.find(u => u.email === emailLower && u.password === password);

    if (!user) {
      return { ok: false, error: 'E-mail ou senha incorretos.' };
    }

    const session = buildSession(user);
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, user: session };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  }

  function getUser() {
    const session = getSession();
    if (!session) return null;
    const user = getUsers().find(u => u.id === session.id);
    return user ? buildSession(user) : session;
  }

  function updateProfile(patch) {
    const session = getSession();
    if (!session) return { ok: false, error: 'Sessão expirada.' };

    const users = getUsers();
    const idx = users.findIndex(u => u.id === session.id);
    if (idx === -1) return { ok: false, error: 'Usuária não encontrada.' };

    const allowed = ['name', 'phone', 'location', 'photo', 'lat', 'lng'];
    allowed.forEach(key => {
      if (patch[key] !== undefined) users[idx][key] = patch[key];
    });
    if (patch.professional && users[idx].professional) {
      users[idx].professional = { ...users[idx].professional, ...patch.professional };
      users[idx].professional = normalizeProfessional(users[idx].professional);
    }
    ['lat', 'lng'].forEach(key => {
      if (users[idx][key] !== undefined && users[idx][key] !== null && users[idx][key] !== '') {
        users[idx][key] = parseFloat(users[idx][key]);
      }
    });
    if (users[idx].name) users[idx].name = users[idx].name.trim();

    saveUsers(users);

    const newSession = buildSession(users[idx]);
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    return { ok: true, user: newSession };
  }

  function updateProfessionalProfile(patch = {}) {
    const session = getSession();
    if (!session || session.role !== 'professional') {
      return { ok: false, error: 'Somente profissionais podem editar este perfil.' };
    }
    return updateProfile({ professional: patch });
  }

  function getProfessionalAccounts() {
    return getUsers()
      .filter(u => u.role === 'professional' && u.professional)
      .map(u => ({
        id: u.id,
        userId: u.id,
        name: u.name,
        email: u.email,
        photo: u.photo || '',
        location: u.location || '',
        lat: u.lat != null ? u.lat : null,
        lng: u.lng != null ? u.lng : null,
        professional: normalizeProfessional(u.professional)
      }));
  }

  function getProfessionalById(id) {
    const user = getUsers().find(u => u.id === id && u.role === 'professional');
    if (!user) return null;
    return {
      id: user.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      photo: user.photo || '',
      location: user.location || '',
      lat: user.lat != null ? user.lat : null,
      lng: user.lng != null ? user.lng : null,
      professional: normalizeProfessional(user.professional || {})
    };
  }

  function isLoggedIn() {
    return getSession() !== null;
  }

  function isProfessional() {
    const s = getSession();
    return !!(s && s.role === 'professional');
  }

  return {
    register,
    login,
    logout,
    getSession,
    getUser,
    updateProfile,
    updateProfessionalProfile,
    getProfessionalAccounts,
    getProfessionalById,
    isLoggedIn,
    isProfessional
  };
})();
