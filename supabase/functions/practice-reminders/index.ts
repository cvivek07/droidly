// practice-reminders: emails people who turned on daily practice reminders and have not finished today's set.
//
// Called two ways:
//   1. Every hour by pg_cron (header x-cron-secret) -> sends the reminders that are due.
//   1b. {"test": "you@example.com"} with the same header -> one sample reminder to that address (nothing saved).
//   2. Unsubscribe: POST ?unsub=<token> (one-click from the mail app) or POST {"unsub": "<token>"} (from droidly.io/practice).
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   RESEND_API_KEY   from resend.com (the same key the announce function uses)
//   REMINDER_FROM    optional, default "Droidly <support@droidly.io>" (droidly.io is verified in Resend)
//   SITE_URL         optional, default https://droidly.io
// The hourly pg_cron job sends x-cron-secret = private.reminder_key, checked through reminder_key_ok
// (migration 20261223080000). Deploy with verify_jwt off.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { decide, emailFor, addDays, localParts, validTz } from './logic.js'

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_PER_RUN = 400

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const url = new URL(req.url)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // ---- Unsubscribe (no sign-in needed: the token itself is the proof) ----
  let unsub = url.searchParams.get('unsub')
  if (!unsub && req.method === 'POST' && !req.headers.get('x-cron-secret')) {
    try { const b = await req.json(); unsub = b && b.unsub } catch { /* not json */ }
  }
  if (unsub) {
    if (!UUID.test(unsub)) return json({ ok: false, error: 'bad_token' }, 400)
    const { error } = await db.from('practice_reminders').update({ enabled: false, updated_at: new Date().toISOString() }).eq('token', unsub)
    return error ? json({ ok: false }, 500) : json({ ok: true })
  }

  // ---- Hourly run ----
  const given = req.headers.get('x-cron-secret') || ''
  const { data: allowed } = given ? await db.rpc('reminder_key_ok', { s: given }) : { data: false }
  if (allowed !== true) return json({ error: 'forbidden' }, 403)
  const key = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('REMINDER_FROM') || 'Droidly <support@droidly.io>'
  if (!key) return json({ error: 'email_not_configured', missing: 'RESEND_API_KEY secret' }, 500)
  const site = (Deno.env.get('SITE_URL') || 'https://droidly.io').replace(/\/$/, '')
  const fnUrl = Deno.env.get('SUPABASE_URL')! + '/functions/v1/practice-reminders'
  const now = new Date()

  const body = await req.json().catch(() => ({})) as { test?: string }
  if (body && body.test) {
    const mail = emailFor({ name: 'Vivek', streak: 3, todayRow: null, site, unsubUrl: `${site}/practice` })
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [body.test], reply_to: 'support@droidly.io', subject: '[Test] ' + mail.subject, html: mail.html, text: mail.text }),
    })
    return json({ test: true, status: r.status, body: await r.json().catch(() => ({})) }, r.ok ? 200 : 502)
  }

  const { data: rems, error } = await db.from('practice_reminders')
    .select('user_id,enabled,hour,tz,token,last_sent,updated_at').eq('enabled', true).limit(5000)
  if (error) return json({ error: error.message }, 500)

  // Cheap pre-filter (time window, already sent) before loading anyone's practice days.
  const due = (rems || []).filter((r) => {
    const p = localParts(now, validTz(r.tz) ? r.tz : 'Asia/Kolkata')
    const late = p.hour - r.hour
    return late >= 0 && late < 3 && !(r.last_sent && r.last_sent >= p.ymd)
  }).slice(0, MAX_PER_RUN)

  const stats: Record<string, number> = { checked: rems?.length || 0, due: due.length, sent: 0 }
  for (const r of due) {
    try {
      const today = localParts(now, validTz(r.tz) ? r.tz : 'Asia/Kolkata').ymd
      const { data: days } = await db.from('practice_days').select('day,items,results')
        .eq('user_id', r.user_id).gte('day', addDays(today, -60))
      const d = decide(r, days || [], now)
      if (!d.send) { stats[d.reason] = (stats[d.reason] || 0) + 1; continue }

      const { data: u } = await db.auth.admin.getUserById(r.user_id)
      const user = u?.user
      const email = user?.email
      if (!user || !email) { stats.no_email = (stats.no_email || 0) + 1; continue }
      const meta = (user.user_metadata || {}) as Record<string, string>
      const unsubPage = `${site}/practice?unsubscribe=${r.token}`
      const mail = emailFor({ name: meta.full_name || meta.name || email.split('@')[0], streak: d.streak, todayRow: d.todayRow, site, unsubUrl: unsubPage })

      const res = await fetch(Deno.env.get('RESEND_API_URL') || 'https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from, to: [email], reply_to: 'support@droidly.io', subject: mail.subject, html: mail.html, text: mail.text,
          headers: { 'List-Unsubscribe': `<${fnUrl}?unsub=${r.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        }),
      })
      if (!res.ok) { console.error('resend', res.status, await res.text()); stats.failed = (stats.failed || 0) + 1; continue }
      await db.from('practice_reminders').update({ last_sent: d.today }).eq('user_id', r.user_id)
      stats.sent++
    } catch (e) {
      console.error('reminder', r.user_id, e)
      stats.failed = (stats.failed || 0) + 1
    }
  }
  return json(stats)
})
