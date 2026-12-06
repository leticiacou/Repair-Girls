/**
 * SupportBot — assistente virtual da Central de Contato.
 * Usa uma IA real (API gratuita Pollinations, sem chave) para ler e
 * responder qualquer mensagem. Se a IA estiver fora do ar, cai nas
 * respostas locais por palavra-chave. Reportes de problema continuam
 * sendo registrados em localStorage para o time técnico.
 */
const SupportBot = (() => {
  const AI_URL = 'https://text.pollinations.ai/';
  const MAX_HISTORY = 10;
  const history = [];

  const SYSTEM_PROMPT = [
    'Você é a assistente virtual "Repair" da Repair Girls, um aplicativo brasileiro de reparos domésticos voltado para mulheres.',
    'Responda SEMPRE em português do Brasil, de forma calorosa, objetiva e profissional, com no máximo 4 frases curtas.',
    'Nunca use markdown, emojis em excesso ou listas longas — é um chat.',
    '',
    'Contexto do app para responder com precisão:',
    '- Clientes mulheres pedem reparos (elétrica, hidráulica, pintura, montagem de móveis, reparos gerais).',
    '- Profissionais mulheres recebem as demandas, podem propor preço, aceitar ou recusar; a cliente aceita ou recusa a proposta.',
    '- O endereço completo só é revelado à profissional depois do aceite.',
    '- Pagamento é SIMULADO nesta versão (Pix aparece como chave, mas não há cobrança real).',
    '- Cursos profissionalizantes têm compra simulada (R$ 28 a R$ 80).',
    '- Verificação de identidade ainda é só uma declaração no cadastro.',
    '- Contas de demonstração: cliente@repairgirls.app / pro@repairgirls.app / pro2@repairgirls.app, senha demo123.',
    '- Cadastro: a usuária escolhe "Sou cliente" ou "Sou profissional" e declara ser mulher.',
    '- Para agendar: login → painel → aba "Novo pedido". O bot avisa profissionais compatíveis automaticamente.',
    '- Para problemas: oriente a pessoa a descrever o que aconteceu; o sistema registra o reporte automaticamente.',
    '- Horário de atendimento humano: seg–sex 8h–18h, sáb 8h–13h. E-mail: repairgirls@outlook.com.'
  ].join('\n');

  // ===== UI =====
  function addMessage(text, fromBot = true) {
    const box = document.getElementById('chatMessages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = 'chat-msg ' + (fromBot ? 'bot' : 'user');
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function addTyping() {
    const box = document.getElementById('chatMessages');
    if (!box) return null;
    const div = document.createElement('div');
    div.className = 'chat-msg bot chat-typing';
    div.textContent = 'digitando…';
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function removeTyping(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  // ===== Respostas locais (fallback sem internet) =====
  function localReply(text) {
    const t = (text || '').toLowerCase();
    if (t.includes('agendar') || t.includes('serviço') || t.includes('servico')) {
      return 'Para agendar, acesse "Meu Painel" → "Novo pedido". O bot avisa as profissionais compatíveis automaticamente!';
    }
    if (t.includes('pagamento') || t.includes('pagar') || t.includes('pix') || t.includes('cartão')) {
      return 'Nesta versão de demonstração o pagamento é simulado. Em breve integraremos Pix/cartão com segurança.';
    }
    if (t.includes('problema') || t.includes('erro') || t.includes('bug') || t.includes('site')) {
      registerReport(text);
      return 'Anotei seu reporte — o time técnico foi avisado. Pode descrever mais um pouco o que aconteceu?';
    }
    if (t.includes('login') || t.includes('conta') || t.includes('entrar') || t.includes('senha')) {
      return 'Se não conseguir entrar, verifique se o e-mail está correto. Contas demo: cliente@repairgirls.app ou pro@repairgirls.app (senha demo123).';
    }
    if (t.includes('profissional') || t.includes('curso') || t.includes('trabalho')) {
      return 'Profissionais podem se cadastrar escolhendo "Sou profissional" no cadastro. Depois acessam o Painel da Profissional para ver demandas e cursos.';
    }
    return 'Posso ajudar com agendamentos, pagamento, problemas no app ou cadastro de profissional. Como posso ajudar?';
  }

  function looksLikeReport(text) {
    const t = (text || '').toLowerCase();
    return t.includes('problema') || t.includes('erro') || t.includes('bug') ||
      t.includes('não funciona') || t.includes('nao funciona') || t.includes('travou') ||
      t.includes('reclama') || t.includes('denuncia');
  }

  function registerReport(text) {
    try {
      const list = JSON.parse(localStorage.getItem('rg_support_reports') || '[]');
      list.push({ text, at: new Date().toISOString() });
      localStorage.setItem('rg_support_reports', JSON.stringify(list.slice(-50)));
    } catch { /* ignore */ }
  }

  // ===== IA =====
  function buildPrompt() {
    const recent = history.slice(-6);
    const lines = recent.map(m => (m.role === 'user' ? 'Cliente' : 'Assistente') + ': ' + m.content);
    return SYSTEM_PROMPT + '\n\n' + lines.join('\n') + '\nAssistente:';
  }

  async function aiReply(userText) {
    const prompt = buildPrompt();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const url = AI_URL + encodeURIComponent(prompt);
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const raw = (await res.text()).trim();
      if (!raw) throw new Error('resposta vazia');
      // A API pode devolver texto puro ou JSON no formato OpenAI
      let text = raw;
      try {
        const data = JSON.parse(raw);
        if (data && data.choices && data.choices[0]) {
          const c = data.choices[0];
          text = (c.message && c.message.content) || c.text || raw;
        }
      } catch { /* texto puro */ }
      text = String(text).trim();
      if (!text) throw new Error('resposta vazia');
      return text;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function handleMessage(text) {
    addMessage(text, false);
    history.push({ role: 'user', content: text });
    if (history.length > MAX_HISTORY * 2) history.splice(0, history.length - MAX_HISTORY * 2);

    if (looksLikeReport(text)) registerReport(text);

    const typing = addTyping();
    let replyText = null;
    try {
      replyText = await aiReply(text);
    } catch {
      replyText = null;
    } finally {
      removeTyping(typing);
    }

    if (!replyText) replyText = localReply(text);
    addMessage(replyText, true);
    history.push({ role: 'assistant', content: replyText });
  }

  // ===== Init =====
  function init() {
    const form = document.getElementById('chatForm');
    const input = document.getElementById('chatInput');
    if (!form || !input) return;

    addMessage('Olá! Sou a Repair, a assistente virtual da Repair Girls. Pode perguntar qualquer coisa sobre o app — eu respondo na hora.');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      handleMessage(text);
    });

    document.querySelectorAll('.chat-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const msg = chip.getAttribute('data-msg') || chip.textContent;
        handleMessage(msg);
      });
    });
  }

  return { init };
})();
