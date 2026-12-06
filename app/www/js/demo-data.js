/**
 * Dados de demonstração — só são criados na primeira vez que o app abre.
 * Não apaga dados existentes.
 */
(function () {
  const SEEDED_KEY = 'rg_demo_seeded_v1';
  if (localStorage.getItem(SEEDED_KEY)) return;

  const now = new Date().toISOString();
  const photo = 'https://i.pravatar.cc/300?img=47';
  const photo2 = 'https://i.pravatar.cc/300?img=44';

  const users = [
    {
      id: 'demo-client-1',
      name: 'Cliente Demo',
      email: 'cliente@repairgirls.app',
      password: 'demo123',
      phone: '(11) 90000-0000',
      location: 'Santo André, SP',
      lat: -23.6637,
      lng: -46.5383,
      photo: '',
      role: 'client',
      createdAt: now
    },
    {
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
        availability: 'Manhã (8h–12h) e Tarde (13h–17h)'
      }
    },
    {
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
        availability: 'Tarde (13h–17h) e Noite (18h–20h)'
      }
    }
  ];

  localStorage.setItem('rg_users', JSON.stringify(users));
  localStorage.setItem('rg_bookings', JSON.stringify([]));
  localStorage.setItem('rg_notifications', JSON.stringify([]));
  localStorage.setItem('rg_course_purchases', JSON.stringify([]));
  localStorage.setItem(SEEDED_KEY, '1');
})();
