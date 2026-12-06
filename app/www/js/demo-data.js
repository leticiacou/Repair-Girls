/**
 * Dados de demonstração — clientes/profissionais fake, CPFs e telefones
 * aleatórios, chaves PIX simuladas e utilitários para o bot de demandas.
 * Na versão v2 faz migração: mantém usuários existentes e só adiciona o que falta.
 * RGDemoUtils fica disponível em todas as páginas (mesmo após o seed).
 */
(function () {
  const SEEDED_KEY = 'rg_demo_seeded_v2';
  const now = new Date().toISOString();
  const photo = 'https://i.pravatar.cc/300?img=47';
  const photo2 = 'https://i.pravatar.cc/300?img=44';

  // ===== Geradores aleatórios (CPF/telefone válidos de mentira) =====
  function randInt(max) {
    return Math.floor(Math.random() * max);
  }

  function pick(arr) {
    return arr[randInt(arr.length)];
  }

  function cpfDigit(base, factor) {
    let sum = 0;
    for (let i = 0; i < base.length; i++) sum += parseInt(base[i], 10) * (factor - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  }

  function randomCPF() {
    let base = '';
    for (let i = 0; i < 9; i++) base += randInt(10);
    const d1 = cpfDigit(base, 10);
    const d2 = cpfDigit(base + d1, 11);
    const digits = base + d1 + d2;
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }

  function randomPhone() {
    const ddd = pick(['11', '12', '19', '27', '28']);
    let num = '9';
    for (let i = 0; i < 8; i++) num += randInt(10);
    return '(' + ddd + ') ' + num.slice(0, 5) + '-' + num.slice(5);
  }

  // ===== Perfis de clientes gerados por bot =====
  const firstNames = ['Ana', 'Beatriz', 'Camila', 'Debora', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Julia', 'Larissa', 'Mariana', 'Natália', 'Olívia', 'Paula', 'Rafaela', 'Sabrina', 'Tatiane', 'Valentina', 'Yasmin'];
  const lastNames = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Ferreira', 'Almeida', 'Costa', 'Pereira', 'Rodrigues', 'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Ribeiro'];

  function makeFakeClient() {
    const stamp = Date.now().toString(36) + randInt(1296).toString(36);
    return {
      id: 'demo-client-bot-' + stamp,
      name: pick(firstNames) + ' ' + pick(lastNames),
      email: 'demo.cliente' + randInt(90000) + randInt(90000) + '@repairgirls.app',
      password: 'demo123',
      phone: randomPhone(),
      cpf: randomCPF(),
      location: 'Santo André, SP',
      lat: -23.6637 + (randInt(100) - 50) / 5000,
      lng: -46.5383 + (randInt(100) - 50) / 5000,
      photo: '',
      role: 'client',
      createdAt: new Date().toISOString()
    };
  }

  window.RGDemoUtils = { randInt, pick, randomCPF, randomPhone, makeFakeClient };

  // DESATIVADO: seed de contas/demo e clientes fake removido — o app
  // funciona de forma orgânica, cada usuário se cadastra de verdade.
  return;

  if (localStorage.getItem(SEEDED_KEY)) return;

  // ===== Seed inicial =====
  const demoClient = {
    id: 'demo-client-1',
    name: 'Cliente Demo',
    email: 'cliente@repairgirls.app',
    password: 'demo123',
    phone: randomPhone(),
    cpf: randomCPF(),
    location: 'Santo André, SP',
    lat: -23.6637,
    lng: -46.5383,
    photo: '',
    role: 'client',
    createdAt: now
  };

  const pro1 = {
    id: 'demo-pro-1',
    name: 'Juliana Demo',
    email: 'pro@repairgirls.app',
    password: 'demo123',
    phone: '',
    location: 'Santo André, SP',
    lat: -23.6637,
    lng: -46.5383,
    photo: photo,
    role: 'professional',
    createdAt: now,
    professional: {
      specialty: 'Reparos Gerais',
      services: ['Reparos Gerais', 'Montagem de Móveis', 'Manutenção Preventiva'],
      serviceArea: 'Santo André — Centro, Campestre, Utinga',
      neighborhoods: ['Centro', 'Campestre', 'Utinga'],
      experienceYears: 5,
      servicesDone: 42,
      rating: 4.9,
      reviewCount: 31,
      feedbacks: [
        { name: 'Cliente Demo', rating: 5, text: 'Serviço rápido e muito caprichado. Recomendo!', date: 'Demo' }
      ],
      availability: 'Manhã (8h–12h) e Tarde (13h–17h)',
      pixKey: randomCPF()
    }
  };

  const pro2 = {
    id: 'demo-pro-2',
    name: 'Mariana Demo',
    email: 'pro2@repairgirls.app',
    password: 'demo123',
    phone: '',
    location: 'Santo André, SP',
    lat: -23.6700,
    lng: -46.5400,
    photo: photo2,
    role: 'professional',
    createdAt: now,
    professional: {
      specialty: 'Hidráulica',
      services: ['Hidráulica', 'Reparos Gerais'],
      serviceArea: 'Santo André — Centro, Campestre, Utinga',
      neighborhoods: ['Centro', 'Campestre', 'Utinga'],
      experienceYears: 7,
      servicesDone: 68,
      rating: 4.8,
      reviewCount: 52,
      feedbacks: [
        { name: 'Cliente Demo', rating: 5, text: 'Resolveu o vazamento na hora. Ótima comunicação!', date: 'Demo' }
      ],
      availability: 'Tarde (13h–17h) e Noite (18h–20h)',
      pixKey: randomPhone().replace(/\D/g, '')
    }
  };

  const fakeClients = [];
  for (let i = 0; i < 8; i++) fakeClients.push(makeFakeClient());

  const seedUsers = [demoClient, pro1, pro2, ...fakeClients];

  // ===== Migração: atualiza usuários existentes sem apagar nada =====
  let users;
  try {
    users = JSON.parse(localStorage.getItem('rg_users')) || [];
  } catch {
    users = [];
  }

  if (!users.length) {
    users = seedUsers;
  } else {
    seedUsers.forEach(su => {
      const idx = users.findIndex(u => u.email === su.email);
      if (idx === -1) {
        // clientes fake antigos (demo-client-fake-N) não atrapalham;
        // só garante que os 3 usuários principais existam
        if (su.id === 'demo-client-1' || su.id === 'demo-pro-1' || su.id === 'demo-pro-2') {
          users.push(su);
        }
      } else {
        const existing = users[idx];
        if (!existing.phone && su.phone) existing.phone = su.phone;
        if (!existing.cpf && su.cpf) existing.cpf = su.cpf;
        if (su.professional && existing.professional && !existing.professional.pixKey) {
          existing.professional.pixKey = su.professional.pixKey;
        }
      }
    });
  }

  localStorage.setItem('rg_users', JSON.stringify(users));

  if (!localStorage.getItem('rg_bookings')) localStorage.setItem('rg_bookings', '[]');
  if (!localStorage.getItem('rg_notifications')) localStorage.setItem('rg_notifications', '[]');
  if (!localStorage.getItem('rg_course_purchases')) localStorage.setItem('rg_course_purchases', '[]');
  localStorage.setItem(SEEDED_KEY, '1');
})();
