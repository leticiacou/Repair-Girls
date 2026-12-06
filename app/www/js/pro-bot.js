/**
 * ProBot — rotina automática que distribui demandas para profissionais.
 * No modo demo roda no aparelho/navegador; no Supabase vira uma Edge Function
 * agendada (ver app/supabase/functions/demand-bot).
 */
const ProBot = (() => {
  const KEY_LAST_NOTIFY = 'rg_bot_last_notify';

  function professionalsFor(demand) {
    const pros = Auth.getProfessionalAccounts();
    return pros.filter(p => {
      if ((demand.declinedBy || []).includes(p.userId || p.id)) return false;
      if (demand.proposedBy === (p.userId || p.id) || demand.acceptedBy === (p.userId || p.id)) return false;
      if (demand.demo) return true;
      return RGDemands.matchesProfessional(demand, p);
    });
  }

  function notifyProfessionals(demand) {
    const targets = professionalsFor(demand);
    targets.forEach(pro => {
      RGStore.createNotification(
        pro.userId || pro.id,
        'Nova demanda compatível',
        `${demand.service} em ${demand.neighborhood || demand.address || 'sua região'} — ${demand.date} ${demand.time}. Preço sugerido: ${RGDemands.formatMoney(demand.suggestedPrice)}.`,
        demand.id,
        'painel-profissional.html'
      );
    });
    return targets.length;
  }

  function onDemandCreated(demand) {
    const count = notifyProfessionals(demand);
    const map = readLastNotify();
    map[demand.id] = RGStore.nowISO();
    writeLastNotify(map);
    return count;
  }

  function readLastNotify() {
    try { return JSON.parse(localStorage.getItem(KEY_LAST_NOTIFY)) || {}; } catch { return {}; }
  }
  function writeLastNotify(map) {
    localStorage.setItem(KEY_LAST_NOTIFY, JSON.stringify(map));
  }

  function hoursSince(iso) {
    if (!iso) return Infinity;
    return (Date.now() - new Date(iso).getTime()) / 36e5;
  }

  function run() {
    const demands = RGDemands.getAll();
    const timeout = (window.RG_CONFIG && RG_CONFIG.demandTimeoutHours) || 24;
    const lastNotify = readLastNotify();
    let changed = false;

    demands.forEach(d => {
      const age = hoursSince(d.createdAt);
      const pending = ['open', 'proposed'].includes(d.status) && !d.acceptedBy;
      if (!pending) return;

      if (age >= timeout) {
        RGDemands.save({ ...d, status: 'expired', updatedAt: RGStore.nowISO() });
        RGStore.createNotification(
          d.userId,
          'Demanda expirada',
          `A demanda "${d.service}" expirou sem aceite. Você pode criar uma nova.`,
          d.id,
          'painel.html'
        );
        changed = true;
        return;
      }

      if (d.status === 'open' && age >= 1 && hoursSince(lastNotify[d.id]) >= 1) {
        notifyProfessionals(d);
        lastNotify[d.id] = RGStore.nowISO();
        changed = true;
      }
    });

    if (changed) writeLastNotify(lastNotify);
    return changed;
  }

  function start() {
    run();
    if (!window.__rgBotInterval) {
      window.__rgBotInterval = setInterval(run, 5 * 60 * 1000);
    }
  }

  document.addEventListener('DOMContentLoaded', start);

  return { onDemandCreated, notifyProfessionals, professionalsFor, run, start };
})();
