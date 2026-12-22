// announce: one-off product update emails to Droidly users through Resend.
//
// Sends as a Resend *broadcast* (free for up to 1,000 contacts/month, no 100/day cap, Resend
// adds and handles the unsubscribe link). Every call needs the x-announce-secret header.
//   {"action":"check"}                      -> is the key set, is the sending domain verified
//   {"action":"recipients"}                 -> how many users would get it
//   {"action":"sync","offset":0,"limit":120}-> add users as contacts in the "Droidly users" segment
//   {"action":"test","to":"you@example.com"}-> one copy to one address (normal email, not the broadcast)
//   {"action":"send","confirm":"SEND ALL"}  -> create and send the broadcast to the segment
//
// Secret: RESEND_API_KEY (from resend.com). Optional: ANNOUNCE_FROM, ANNOUNCE_REPLY_TO.
// The x-announce-secret value is private.announce_key (migration 20261218070000); calls come from the
// database through pg_net, so the key never leaves Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2'

const RESEND = 'https://api.resend.com'
const FROM = Deno.env.get('ANNOUNCE_FROM') || 'Droidly <support@droidly.io>'
const REPLY_TO = Deno.env.get('ANNOUNCE_REPLY_TO') || 'support@droidly.io'
const SEGMENT = 'Droidly users'
const CAMPAIGN = 'Roadmap update, December 2026'
// the owner's own and test accounts
const EXCLUDE = new Set(['cvivek07@gmail.com', 'testandroid075@gmail.com', 'testmobile5576@gmail.com',
  'vivektesting66@gmail.com', 'vivek.choudhary2@nykaa.com', 'vivek.choudharyr2@nykaa.com'])

const SUBJECT = 'Droidly now builds your Android interview plan for you'
const ITEMS: [string, string][] = [
  ['Your interview roadmap', 'tell it your level (SDE 1 to Architect), the type of company and your interview date. You get the 13 topics in the order that matters for you, and a readiness score that grows as you work through them.'],
  ['Learn, practise, then check yourself', 'each topic has a short lesson, its practice questions with answers right there, and a 5-question assessment. Finish both and the topic is complete.'],
  ['The question bank', '600+ questions with Kotlin answers. Tick Done or Save on any question and it stays in your account on every device.'],
  ['Daily practice', '5 questions a day from your plan. The ones you miss come back until they stick.'],
  ['System design', '13 in-depth mobile system design chapters with clear diagrams, from an analytics SDK to payments and video streaming.'],
  ['Concept lessons', 'Compose, coroutines, MVVM, DI, Room and more, rewritten to be easier to read.'],
]
const CTA = 'https://droidly.io/roadmap'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function html(unsub: string) {
  const li = ITEMS.map(([h, t]) =>
    `<tr><td style="padding:0 0 14px;font:16px/24px Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#404040">` +
    `<strong style="color:#171717">${esc(h)}:</strong> ${esc(t)}</td></tr>`).join('')
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f5f5f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e5e5;border-radius:12px">
<tr><td style="padding:32px 32px 8px">
  <a href="https://droidly.io" style="text-decoration:none;font:800 22px/28px Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#171717;letter-spacing:-.5px">
  <img src="https://droidly.io/assets/logo.png" width="22" height="25" alt="" style="vertical-align:baseline;border:0;margin-right:8px">Droidly</a>
</td></tr>
<tr><td style="padding:16px 32px 0;font:16px/24px Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#404040">
  <p style="margin:0 0 16px">Hi,</p>
  <p style="margin:0 0 20px">Droidly has grown a lot since you signed up. It now builds an interview plan around your level, the kind of company you're aiming for and your interview date, then shows how ready you are as you work through it. Here's what's new:</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${li}</table>
</td></tr>
<tr><td style="padding:8px 32px 8px">
  <a href="${CTA}" style="display:inline-block;background:#2e6040;color:#ffffff;text-decoration:none;font:600 16px/24px Inter,Segoe UI,Helvetica,Arial,sans-serif;padding:12px 20px;border-radius:8px">Build your plan</a>
</td></tr>
<tr><td style="padding:20px 32px 32px;font:16px/24px Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#404040">
  <p style="margin:0 0 20px">What should we cover next? Just reply to this email.</p>
  <p style="margin:0">Vivek<br><span style="color:#737373">Founder, Droidly</span></p>
</td></tr>
</table>
<p style="max-width:560px;margin:16px auto 0;font:13px/20px Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#737373;text-align:center">
You're getting this because you have a Droidly account. <a href="${unsub}" style="color:#737373">Unsubscribe</a></p>
</td></tr></table></body></html>`
}
function text(unsub: string) {
  return `Hi,

Droidly has grown a lot since you signed up. It now builds an interview plan around your level, the kind of company you're aiming for and your interview date, then shows how ready you are as you work through it. Here's what's new:

${ITEMS.map(([h, t]) => `• ${h}: ${t}`).join('\n\n')}

Build your plan: ${CTA}

What should we cover next? Just reply to this email.

Vivek
Founder, Droidly

You're getting this because you have a Droidly account. Unsubscribe: ${unsub}`
}

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b, null, 1), { status, headers: { 'Content-Type': 'application/json' } })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const given = req.headers.get('x-announce-secret') || ''
  const { data: allowed } = given ? await db.rpc('announce_key_ok', { s: given }) : { data: false }
  if (allowed !== true) return json({ error: 'unauthorized' }, 401)
  const { action, to, confirm, offset = 0, limit = 120 } = await req.json().catch(() => ({}))
  const key = Deno.env.get('RESEND_API_KEY')
  const rs = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(RESEND + path, { ...init, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } })
    return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) as Record<string, any> }
  }
  if (!key) return json({ ready: false, missing: 'RESEND_API_KEY secret' })

  if (action === 'check') {
    const d = await rs('/domains')
    return json({ ready: d.ok, from: FROM, reply_to: REPLY_TO, domains: d.ok ? (d.body.data || []).map((x: any) => ({ name: x.name, status: x.status })) : d.body })
  }

  // confirmed users, minus the owner's and test accounts
  const users: { email: string; first: string }[] = []
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) return json({ error: error.message }, 500)
    for (const u of data.users) {
      const email = (u.email || '').toLowerCase().trim()
      if (!email || !u.email_confirmed_at || EXCLUDE.has(email)) continue
      const md = (u.user_metadata || {}) as Record<string, string>
      const first = String(md.full_name || md.name || '').trim().split(/\s+/)[0] || ''
      users.push({ email, first: first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : '' })
    }
    if (data.users.length < 1000) break
  }
  if (action === 'recipients') return json({ count: users.length })

  if (action === 'test') {
    if (!to) return json({ error: 'to is required' }, 400)
    const r = await rs('/emails', { method: 'POST', body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: SUBJECT, html: html('https://droidly.io'), text: text('https://droidly.io') }) })
    return json(r, r.ok ? 200 : 502)
  }

  // the segment every user goes into
  const segs = await rs('/segments')
  if (!segs.ok) return json({ step: 'list segments', ...segs }, 502)
  let seg = (segs.body.data || []).find((s: any) => s.name === SEGMENT)
  if (!seg) {
    const c = await rs('/segments', { method: 'POST', body: JSON.stringify({ name: SEGMENT }) })
    if (!c.ok) return json({ step: 'create segment', ...c }, 502)
    seg = c.body
  }

  if (action === 'sync') {
    let added = 0, existing = 0
    const errors: unknown[] = []
    for (const u of users.slice(offset, offset + limit)) {
      const c = await rs('/contacts', { method: 'POST', body: JSON.stringify({ email: u.email, first_name: u.first || undefined, unsubscribed: false, segments: [{ id: seg.id }] }) })
      if (c.ok) added++
      else {
        await sleep(110)
        const a = await rs(`/contacts/${encodeURIComponent(u.email)}/segments/${seg.id}`, { method: 'POST' })
        if (a.ok) existing++
        else errors.push({ email: u.email, create: c.body, add: a.body })
      }
      await sleep(110) // stay under Resend's 10 requests a second
    }
    return json({ segment: seg.id, total: users.length, offset, done: Math.min(offset + limit, users.length), added, existing, errors: errors.slice(0, 10), errorCount: errors.length })
  }

  if (action === 'send') {
    if (confirm !== 'SEND ALL') return json({ error: 'pass confirm: "SEND ALL"' }, 400)
    const b = await rs('/broadcasts', { method: 'POST', body: JSON.stringify({
      segment_id: seg.id, from: FROM, reply_to: REPLY_TO, subject: SUBJECT, name: CAMPAIGN,
      html: html('{{{RESEND_UNSUBSCRIBE_URL}}}'), text: text('{{{RESEND_UNSUBSCRIBE_URL}}}'), send: true }) })
    return json(b, b.ok ? 200 : 502)
  }
  return json({ error: 'unknown action' }, 400)
})
