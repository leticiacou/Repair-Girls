/**
 * Ponte para o fluxo de demandas.
 * Mantido por compatibilidade com páginas que já esperam js/bookings.js.
 */
(function () {
  function refresh() {
    // As telas de painel chamam RGDemands/ProBot diretamente.
    if (window.ProBot && ProBot.run) ProBot.run();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (window.ProBot && ProBot.start) ProBot.start();
    else if (window.ProBot && ProBot.run) ProBot.run();
  });

  window.RGBookings = { refresh };
})();
