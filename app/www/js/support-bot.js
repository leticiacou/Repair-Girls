/**
 * SupportBot — assistente virtual simples da Central de Contato.
 * Respostas automáticas para dúvidas frequentes e registro de reportes.
 */
const SupportBot = (() => {
  function addMessage(text, fromBot = true) {
    const box = document.getElementById('chatMessages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = 'chat-msg ' + (fromBot ? 'bot' : 'user');
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function reply(text) {
    const t = (text || '').toLowerCase();
    if (t.includes('agendar') || t.includes('serviço') || t.includes('servico')) {
      return 'Para agendar, acesse "Meu Painel" → "Novo pedido". O bot avisa as profissionais compatíveis automaticamente!';
    }
    if (t.includes('pagamento') || t.includes('pagar') || t.includes('pix') || t.includes('cartão')) {
      return 'Nesta versão de demonstração o pagamento é simulado. Em breve integraremos Pix/cartão com segurança.';
    }
    if (t.includes('problema') || t.includes('erro') || t.includes('bug') || t.includes('site')) {
      addMessage('Anotei seu reporte. O time técnico foi avisado. Pode descrever mais um pouco o que aconteceu?', true);
      localStorage.setItem('rg_support_reports', JSON.stringify([
        ...(JSON.parse(localStorage.getItem('rg_support_reports') || '[]')),
        { text, at: new Date().toISOString() }
      ].slice(-50)));
      return null;
    }
    if (t.includes('login') || t.includes('conta') || t.includes('entrar') || t.includes('senha')) {
      return 'Se não conseguir entrar, verifique se o e-mail está correto. Contas demo: cliente@repairgirls.app ou pro@repairgirls.app (senha demo123).';
    }
    if (t.includes('profissional') || t.includes('curso') || t.includes('trabalho')) {
      return 'Profissionais podem se cadastrar escolhendo "Sou profissional" no cadastro. Depois acessam o Painel da Profissional para ver demandas e cursos.';
    }
    return 'Posso ajudar com agendamentos, pagamento, problemas no app ou cadastro de profissional. Como posso ajudar?';
  }

  function init() {
    const form = document.getElementById('chatForm');
    const input = document.getElementById('chatInput');
    if (!form || !input) return;

    addMessage('Olá! Sou a assistente da Repair Girls. Como posso ajudar?');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      addMessage(text, false);
      input.value = '';
      setTimeout(() => {
        const r = reply(text);
        if (r) addMessage(r, true);
      }, 400);
    });

    document.querySelectorAll('.chat-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const msg = chip.getAttribute('data-msg') || chip.textContent;
        addMessage(msg, false);
        setTimeout(() => {
          const r = reply(msg);
          if (r) addMessage(r, true);
        }, 400);
      });
    });
  }

  return { init };
})();
