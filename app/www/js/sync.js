/**
 * RGSync — sincroniza as coleções do app com o Supabase (modo demo).
 *
 * Em vez de tabelas relacionais, usa uma tabela genérica `rg_kv`
 * (key + value jsonb): cada coleção do app vira um "documento" JSON.
 * Funciona sem login do Supabase — as políticas demo permitem tudo.
 *
 * Fluxo:
 *  - Ao abrir o app: baixa o estado remoto e mescla no localStorage;
 *  - A cada escrita local: envia a coleção atualizada em background;
 *  - Se o Supabase estiver fora, o app continua 100% local.
 */
const RGSync = (() => {
  const KEYS = ['rg_users', 'rg_bookings', 'rg_notifications', 'rg_course_purchases'];
  const MARK = (k) => 'rg_sync_' + k;
  const timers = {};
  let pulled = false;

  function cfg() { return window.RG_CONFIG || {}; }
  function enabled() {
    const c = cfg();
    return c.useSupabase === true && !!c.supabaseUrl && !!c.supabaseAnonKey;
  }
  function endpoint() {
    return cfg().supabaseUrl.replace(/\/$/, '') + '/rest/v1/rg_kv';
  }
  function headers() {
    const key = cfg().supabaseAnonKey;
    return {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json'
    };
  }

  async function pull() {
    if (!enabled()) return;
    try {
      const res = await fetch(endpoint() + '?select=key,value,updated_at', { headers: headers() });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows)) return;
      rows.forEach(r => {
        if (!KEYS.includes(r.key) || r.value === undefined) return;
        const marker = localStorage.getItem(MARK(r.key)) || '';
        // remoto mais novo que o último ponto sincronizado → aplica
        if (r.updated_at > marker) {
          localStorage.setItem(r.key, JSON.stringify(r.value));
          localStorage.setItem(MARK(r.key), r.updated_at);
        }
      });
      pulled = true;
    } catch (e) {
      console.warn('[RGSync] pull falhou:', e);
    }
  }

  async function push(key) {
    if (!enabled() || !KEYS.includes(key)) return;
    const raw = localStorage.getItem(key);
    if (raw == null) return;
    let value;
    try { value = JSON.parse(raw); } catch { return; }
    const now = new Date().toISOString();
    try {
      const res = await fetch(endpoint(), {
        method: 'POST',
        headers: { ...headers(), Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ key, value, updated_at: now })
      });
      if (res.ok) localStorage.setItem(MARK(key), now);
    } catch (e) {
      console.warn('[RGSync] push falhou (' + key + '):', e);
    }
  }

  function schedulePush(key) {
    if (!enabled() || !KEYS.includes(key)) return;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => push(key), 800);
  }

  // Intercepta escritas locais das coleções sincronizadas
  function patchLocalStorage() {
    const orig = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function (k, v) {
      orig(k, v);
      schedulePush(k);
    };
  }

  function init() {
    if (!enabled()) return;
    patchLocalStorage();
    document.addEventListener('DOMContentLoaded', () => {
      pull().finally(() => {
        // envia o estado local para popular o banco na primeira vez
        KEYS.forEach(k => { if (localStorage.getItem(k) != null) push(k); });
      });
    });
  }

  init();

  return { pull, push, enabled };
})();
