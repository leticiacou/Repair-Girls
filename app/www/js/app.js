/**
 * App — navegação, modal de login, hamburger, toast.
 * Presente em todas as páginas.
 */

// Toast
function showToast(message, duration = 3500) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

// Geolocalização do dispositivo + reverse geocode (OpenStreetMap/Nominatim, sem chave)
// Retorna { lat, lng, city, state, address } ou { error }
window.RGGeoLocate = function (onDone) {
  if (!navigator.geolocation) {
    onDone({ error: 'unsupported' });
    return;
  }
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    let city = '', state = '', address = '';
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&accept-language=pt-BR`
      );
      const data = await res.json();
      const a = data.address || {};
      city = a.city || a.town || a.municipality || a.village || a.county || '';
      state = a.state_code || a.state || '';
      const road = [a.house_number, a.road || a.pedestrian || a.path].filter(Boolean).join(', ');
      const suburb = a.suburb || a.neighbourhood || a.quarter || '';
      address = [road, suburb, city && state ? `${city}/${state}` : city || state]
        .filter(Boolean).join(', ');
    } catch (err) {
      // Reverse geocode falhou — coordenadas ainda são válidas
    }
    onDone({ lat, lng, city, state, address });
  }, (err) => onDone({ error: err.code }), { timeout: 10000, maximumAge: 60000 });
};

// Botão "Usar minha localização" — preenche cidade/UF + guarda coordenadas em inputs ocultos
// Uso: data-locate="reg" lê regLocation/regLat/regLng | data-locate="profile" lê profileLocation/profileLat/profileLng
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn-locate');
  if (!btn) return;

  const prefix = btn.getAttribute('data-locate');
  const locInput = document.getElementById(btn.getAttribute('data-locate-text') || (prefix + 'Location'));
  const latInput = document.getElementById(prefix + 'Lat');
  const lngInput = document.getElementById(prefix + 'Lng');

  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳';
  showToast('Obtendo sua localização...');

  RGGeoLocate((result) => {
    if (result.error) {
      btn.textContent = original;
      btn.disabled = false;
      showToast(result.error === 'unsupported'
        ? 'Geolocalização não suportada neste navegador. Digite sua cidade manualmente.'
        : 'Não foi possível obter sua localização. Digite manualmente ou verifique a permissão do navegador.');
      return;
    }

    if (latInput) latInput.value = result.lat;
    if (lngInput) lngInput.value = result.lng;
    if (locInput) {
      const cityState = result.city && result.state
        ? `${result.city}, ${result.state}`
        : (result.city || result.state || '');
      // Campos de endereço (ex.: endereço do serviço) recebem a rua completa
      const value = btn.hasAttribute('data-locate-address')
        ? (result.address || cityState)
        : (cityState || result.address);
      if (value) locInput.value = value;
    }

    btn.textContent = '✅';
    showToast('Localização detectada com sucesso!');
    setTimeout(() => {
      btn.textContent = original;
      btn.disabled = false;
    }, 2000);
  });
});

// Hamburger
const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('navLinks');

if (hamburger && navLinks) {
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    navLinks.classList.toggle('open');
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('open');
      navLinks.classList.remove('open');
    });
  });
}

// Auth modal
const authOverlay = document.getElementById('authOverlay');
const authClose = document.getElementById('authClose');
const loginFormDiv = document.getElementById('loginForm');
const registerFormDiv = document.getElementById('registerForm');

function openAuthModal(showRegister = false) {
  if (!authOverlay) return;
  authOverlay.classList.add('show');
  if (showRegister) {
    loginFormDiv.style.display = 'none';
    registerFormDiv.style.display = 'block';
  } else {
    loginFormDiv.style.display = 'block';
    registerFormDiv.style.display = 'none';
  }
  document.querySelectorAll('.auth-error').forEach(e => e.classList.remove('show'));
}

function closeAuthModal() {
  if (authOverlay) authOverlay.classList.remove('show');
}

function panelUrlFor(session) {
  return session && session.role === 'professional' ? 'painel-profissional.html' : 'painel.html';
}

// Open login triggers
document.querySelectorAll('#openLogin, #heroLogin, #ctaLogin, #panelLoginBtn').forEach(el => {
  if (el) {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      if (Auth.isLoggedIn()) {
        window.location.href = panelUrlFor(Auth.getSession());
      } else {
        openAuthModal(false);
      }
    });
  }
});

if (authClose) authClose.addEventListener('click', closeAuthModal);

if (authOverlay) {
  authOverlay.addEventListener('click', (e) => {
    if (e.target === authOverlay) closeAuthModal();
  });
}

// Toggle between login / register
const showRegisterBtn = document.getElementById('showRegister');
const showLoginBtn = document.getElementById('showLogin');

if (showRegisterBtn) {
  showRegisterBtn.addEventListener('click', () => openAuthModal(true));
}
if (showLoginBtn) {
  showLoginBtn.addEventListener('click', () => openAuthModal(false));
}

// Login form submit
const loginFormEl = document.getElementById('loginFormEl');
const loginError = document.getElementById('loginError');

if (loginFormEl) {
  loginFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const result = Auth.login(email, password);

    if (result.ok) {
      closeAuthModal();
      showToast('Bem-vinda de volta, ' + result.user.name + '!');
      updateNavForUser();
      setTimeout(() => {
        window.location.href = panelUrlFor(result.user);
      }, 800);
    } else {
      loginError.textContent = result.error;
      loginError.classList.add('show');
    }
  });
}

// Register form submit
const registerFormEl = document.getElementById('registerFormEl');
const registerError = document.getElementById('registerError');

if (registerFormEl) {
  registerFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const phoneInput = document.getElementById('regPhone');
    const locationInput = document.getElementById('regLocation');
    const latInput = document.getElementById('regLat');
    const lngInput = document.getElementById('regLng');
    const roleInput = document.getElementById('regRole');
    const declarationInput = document.getElementById('regDeclaration');
    const role = roleInput ? roleInput.value : 'client';
    const proFields = collectProfessionalFields();

    const result = Auth.register(name, email, password, {
      phone: phoneInput ? phoneInput.value : '',
      location: locationInput ? locationInput.value : '',
      lat: latInput ? latInput.value : null,
      lng: lngInput ? lngInput.value : null,
      role,
      declaration: declarationInput ? declarationInput.checked : false,
      ...proFields
    });

    if (result.ok) {
      closeAuthModal();
      showToast('Conta criada com sucesso! Bem-vinda, ' + result.user.name + '!');
      updateNavForUser();
      setTimeout(() => {
        window.location.href = panelUrlFor(result.user);
      }, 800);
    } else {
      registerError.textContent = result.error;
      registerError.classList.add('show');
    }
  });
}

function collectProfessionalFields() {
  const val = (id) => {
    const el = document.getElementById(id);
    return el ? el.value : '';
  };
  return {
    photoData: val('regPhotoData'),
    specialty: val('regSpecialty'),
    serviceArea: val('regServiceArea'),
    neighborhoods: val('regNeighborhoods'),
    experienceYears: val('regExperienceYears'),
    availability: val('regAvailability')
  };
}

function fileToDataUrlApp(file, cb) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const side = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    URL.revokeObjectURL(url);
    cb(canvas.toDataURL('image/jpeg', 0.85));
  };
  img.src = url;
}

function enhanceRegisterForm() {
  const form = document.getElementById('registerFormEl');
  if (!form || document.getElementById('regRole')) return;

  const services = (window.RG_CONFIG && RG_CONFIG.services) || ['Elétrica', 'Hidráulica', 'Pintura', 'Montagem de Móveis', 'Reparos Gerais', 'Manutenção Preventiva'];
  const serviceOptions = services.map(s => `<option value="${s}">${s}</option>`).join('');
  const submitBtn = form.querySelector('button[type="submit"]');
  if (!submitBtn) return;

  const html = `
    <div class="form-group">
      <label for="regRole">Tipo de conta</label>
      <select id="regRole">
        <option value="client">Sou cliente</option>
        <option value="professional">Sou profissional</option>
      </select>
    </div>
    <div class="form-group auth-declaration">
      <label class="auth-check">
        <input type="checkbox" id="regDeclaration" required />
        Declaro que sou mulher e aceito os termos de uso da plataforma.
      </label>
    </div>
    <div id="regProFields" style="display:none;">
      <div class="form-group">
        <label for="regPhotoFile">Foto de perfil</label>
        <input type="file" id="regPhotoFile" accept="image/*" />
        <input type="hidden" id="regPhotoData" />
        <small class="form-note">Opcional — aparece no seu perfil público.</small>
      </div>
      <div class="form-group">
        <label for="regSpecialty">Área de atuação</label>
        <select id="regSpecialty">
          <option value="">Selecione...</option>
          ${serviceOptions}
        </select>
      </div>
      <div class="form-group">
        <label for="regServiceArea">Área de atendimento (cidade/bairros)</label>
        <input type="text" id="regServiceArea" placeholder="Ex.: Santo André — Centro, Campestre, Utinga" />
      </div>
      <div class="form-group">
        <label for="regNeighborhoods">Bairros atendidos (opcional)</label>
        <input type="text" id="regNeighborhoods" placeholder="Centro, Campestre, Utinga" />
      </div>
      <div class="form-group">
        <label for="regExperienceYears">Anos de experiência</label>
        <input type="number" id="regExperienceYears" min="0" placeholder="Ex.: 5" />
      </div>
      <div class="form-group">
        <label for="regAvailability">Disponibilidade (opcional)</label>
        <input type="text" id="regAvailability" placeholder="Manhã / Tarde / Noite" />
      </div>
    </div>`;

  submitBtn.insertAdjacentHTML('beforebegin', html);

  const roleInput = document.getElementById('regRole');
  const proFields = document.getElementById('regProFields');
  const photoInput = document.getElementById('regPhotoFile');

  function toggleProFields() {
    const isPro = roleInput.value === 'professional';
    proFields.style.display = isPro ? 'block' : 'none';
    ['regSpecialty', 'regServiceArea'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.required = isPro;
    });
    if (photoInput) photoInput.required = false;
  }

  roleInput.addEventListener('change', toggleProFields);
  toggleProFields();

  if (photoInput) {
    photoInput.addEventListener('change', () => {
      const file = photoInput.files[0];
      const hidden = document.getElementById('regPhotoData');
      if (!file || !hidden) return;
      fileToDataUrlApp(file, (dataUrl) => { hidden.value = dataUrl; });
    });
  }
}

// Update nav for logged-in user
function updateNavForUser() {
  const session = Auth.getSession();
  const loginBtn = document.getElementById('openLogin');
  if (loginBtn && session) {
    loginBtn.textContent = session.role === 'professional' ? 'Painel Profissional' : 'Meu Painel';
    loginBtn.href = panelUrlFor(session);
  }
}

// On page load
document.addEventListener('DOMContentLoaded', () => {
  enhanceRegisterForm();
  updateNavForUser();
});
