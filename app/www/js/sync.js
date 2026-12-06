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
// Reset de fábrica: abra qualquer página com ?reset=1 na URL para
// apagar TODOS os dados locais do app e recarregar limpo.
// Ex.: http://localhost:8081/index.html?reset=1
try {
  if (new URLSearchParams(window.location.search).has('reset')) {
    localStorage.clear();
    const url = new URL(window.location.href);
    url.searchParams.delete('reset');
    window.location.replace(url.toString());
  }
} catch (e) { /* ignore */ }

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

  // Une duas listas de objetos por id, ficando com a versão mais recente
  // de cada item — evita que um pull remoto apague dados que só existem
  // localmente (o que causava "Demanda não encontrada" na tela).
  function mergeById(localArr, remoteArr) {
    if (!Array.isArray(localArr) || !Array.isArray(remoteArr)) return remoteArr;
    const map = new Map();
    const keyOf = (x) => (x && x.id != null ? 'id:' + x.id : 'j:' + JSON.stringify(x));
    const tsOf = (x) => Date.parse((x && (x.updatedAt || x.updated_at || x.createdAt || x.created_at)) || 0) || 0;
    localArr.forEach(x => map.set(keyOf(x), x));
    remoteArr.forEach(x => {
      const k = keyOf(x);
      const prev = map.get(k);
      if (!prev || tsOf(x) >= tsOf(prev)) map.set(k, x);
    });
    return Array.from(map.values());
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
        // remoto mais novo que o último ponto sincronizado → mescla no local
        if (r.updated_at > marker) {
          let localVal = null;
          try { localVal = JSON.parse(localStorage.getItem(r.key) || 'null'); } catch { localVal = null; }
          const merged = mergeById(localVal, r.value);
          localStorage.setItem(r.key, JSON.stringify(merged));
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
      // sincroniza periodicamente para dois aparelhos verem as mesmas demandas
      setInterval(pull, 15000);
    });
  }

  init();

  return { pull, push, enabled };
})();
