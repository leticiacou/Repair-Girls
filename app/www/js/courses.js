/**
 * Cursos profissionalizantes — catálogo e compra simulada.
 * O pagamento é simulado nesta primeira versão.
 */
const RGCourses = (() => {
  const COURSES = [
    {
      id: 'eletrica-basica',
      title: 'Instalações Elétricas Básicas',
      level: 'Básico',
      price: 28,
      duration: '4h',
      description: 'Aprenda a identificar circuitos, trocar tomadas e interruptores e fazer pequenas instalações com segurança.',
      topics: ['Segurança elétrica', 'Tomadas e interruptores', 'Disjuntores', 'Iluminação residencial']
    },
    {
      id: 'hidraulica-residencial',
      title: 'Hidráulica Residencial',
      level: 'Intermediário',
      price: 50,
      duration: '6h',
      description: 'Vazamentos, torneiras, sifões e chuveiros: aprenda a diagnosticar e reparar os problemas mais comuns.',
      topics: ['Vazamentos', 'Torneiras e sifões', 'Chuveiros', 'Pressão da água']
    },
    {
      id: 'pintura-acabamento',
      title: 'Pintura e Acabamento',
      level: 'Básico',
      price: 28,
      duration: '5h',
      description: 'Preparação de superfície, escolha de tinta, técnicas de pintura e acabamento fino.',
      topics: ['Preparação', 'Tipos de tinta', 'Pincel e rolo', 'Acabamento']
    },
    {
      id: 'montagem-moveis',
      title: 'Montagem de Móveis',
      level: 'Básico',
      price: 28,
      duration: '4h',
      description: 'Montagem segura de móveis planejados, fixação em parede e nível — sem gambiarra.',
      topics: ['Ferramentas', 'Nivelamento', 'Fixação em parede', 'Acabamento']
    },
    {
      id: 'precificacao-atendimento',
      title: 'Precificação e Atendimento ao Cliente',
      level: 'Avançado',
      price: 80,
      duration: '3h',
      description: 'Como calcular preço justo, negociar propostas e atender clientes com empatia e profissionalismo.',
      topics: ['Custo e margem', 'Propostas', 'Comunicação', 'Pós-venda']
    },
    {
      id: 'manutencao-preventiva',
      title: 'Manutenção Preventiva Residencial',
      level: 'Intermediário',
      price: 50,
      duration: '6h',
      description: 'Roteiros de vistoria, checklist de segurança e plano de manutenção para casas e apartamentos.',
      topics: ['Checklist', 'Segurança', 'Relatório técnico', 'Agenda de manutenção']
    }
  ];

  function formatPrice(price) {
    return 'R$ ' + Number(price).toFixed(0);
  }

  function getAll() {
    return COURSES.slice();
  }

  function getById(id) {
    return COURSES.find(c => c.id === id) || null;
  }

  function purchase(userId, courseId) {
    const course = getById(courseId);
    if (!course) return { ok: false, error: 'Curso não encontrado.' };
    return RGStore.purchaseCourse(userId, course);
  }

  return { getAll, getById, purchase, formatPrice };
})();
