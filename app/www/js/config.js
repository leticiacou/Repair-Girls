/**
 * Configuração do app Repair Girls.
 * Preencha com as chaves do Supabase quando criar o projeto gratuito.
 * Enquanto estiver vazio, o app funciona em modo demonstração (localStorage).
 */
window.RG_CONFIG = {
  appName: 'Repair Girls',
  // Cole aqui a URL do seu projeto Supabase (ex.: https://xxxx.supabase.co)
  supabaseUrl: 'https://cafjgbywxjoffjfnoopo.supabase.co',
  // Cole aqui a chave pública anon (NÃO é a service_role)
  supabaseAnonKey: 'sb_publishable_sYDpwyA1nhhxDIOn0aYjHQ_KS9Qigh7',
  // true = tenta usar Supabase | false = modo demo local
  useSupabase: true,

  services: [
    'Elétrica',
    'Hidráulica',
    'Pintura',
    'Montagem de Móveis',
    'Reparos Gerais',
    'Manutenção Preventiva'
  ],

  servicePrices: {
    'Elétrica': { base: 120, max: 350 },
    'Hidráulica': { base: 150, max: 400 },
    'Pintura': { base: 200, max: 600 },
    'Montagem de Móveis': { base: 100, max: 300 },
    'Reparos Gerais': { base: 90, max: 250 },
    'Manutenção Preventiva': { base: 250, max: 500 }
  },

  demandTimeoutHours: 24
};
