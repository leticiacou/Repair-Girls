// Edge Function: demand-bot
// Distribui demandas para profissionais compatíveis e expira demandas sem resposta.
// Deploy: supabase functions deploy demand-bot
// Agendar: Supabase Dashboard > Database > Cron ou GitHub Actions chamando esta URL.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const BOT_SECRET = Deno.env.get('BOT_SECRET') || SERVICE_ROLE
const TIMEOUT_HOURS = Number(Deno.env.get('DEMAND_TIMEOUT_HOURS') || 24)

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false }
})

function norm(s: any) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
}

function serviceMatch(demand: any, pro: any) {
  const services = (pro.services && pro.services.length ? pro.services : [pro.specialty]).map(norm)
  const service = norm(demand.service)
  return services.includes(service) || norm(pro.specialty) === service
}

function areaMatch(demand: any, pro: any) {
  const needles = [demand.neighborhood, demand.address, pro.service_area, pro.location, ...(pro.neighborhoods || [])].map(norm).filter(Boolean)
  if (!needles.length) return true
  const haystack = needles.join(' | ')
  return needles.some(n => haystack.includes(n) || n.includes(haystack))
}

function hoursSince(iso: string) {
  return (Date.now() - new Date(iso).getTime()) / 36e5
}

Deno.serve(async (req) => {
  try {
    const secret = req.headers.get('x-bot-secret') || new URL(req.url).searchParams.get('secret')
    if (secret !== BOT_SECRET) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } })
    }

    const { data: professionals, error: proError } = await supabase
      .from('profiles')
      .select('id,name,location,service_area,neighborhoods,services,specialty')
      .eq('role', 'professional')

    if (proError) throw proError

    const { data: demands, error: demError } = await supabase
      .from('demands')
      .select('*')
      .in('status', ['open', 'proposed'])

    if (demError) throw demError

    let notified = 0
    let expired = 0

    for (const demand of demands || []) {
      const age = hoursSince(demand.created_at)
      if (age >= TIMEOUT_HOURS) {
        await supabase.from('demands').update({ status: 'expired', updated_at: new Date().toISOString() }).eq('id', demand.id)
        await supabase.from('notifications').insert({
          user_id: demand.client_id,
          title: 'Demanda expirada',
          message: `A demanda "${demand.service}" expirou sem aceite. Você pode criar uma nova.`,
          demand_id: demand.id,
          link: 'painel.html'
        })
        expired++
        continue
      }

      if (demand.status !== 'open') continue
      const matches = (professionals || []).filter(p => serviceMatch(demand, p) && areaMatch(demand, p))
      for (const pro of matches) {
        const { data: existing } = await supabase
          .from('notifications')
          .select('id')
          .eq('user_id', pro.id)
          .eq('demand_id', demand.id)
          .eq('title', 'Nova demanda compatível')
          .limit(1)

        if (existing && existing.length) continue
        await supabase.from('notifications').insert({
          user_id: pro.id,
          title: 'Nova demanda compatível',
          message: `${demand.service} em ${demand.neighborhood || demand.address || 'sua região'} — ${demand.scheduled_date || ''} ${demand.scheduled_time || ''}. Preço sugerido: R$ ${demand.suggested_price || 'a combinar'}.`,
          demand_id: demand.id,
          link: 'painel-profissional.html'
        })
        notified++
      }
    }

    return new Response(JSON.stringify({ ok: true, notified, expired }), {
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }
})
