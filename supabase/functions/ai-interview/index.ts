// ai-interview: the AI mock interviewer (a 20-minute text chat round on Android concepts).
//
// POST, signed in (Authorization: Bearer <user access token>), JSON body:
//   {"action":"config"}                                -> { ai: true|false, providers: ["Groq", ...], perDay: n, unlimited: true|false }
//   {"action":"start","topic":"mixed"|"<topic id>","level":"SDE 1"|"SDE 2"|"SDE 3"|"Staff","style":"startup"|"product"|"bigtech"}
//        -> today's session (resumed if one is running), or 429 {error:"limit"} after one a day
//   {"action":"reply","session":"<id>","text":"..."}   AI mode: the interviewer's next message (503 {error:"busy"} if no AI answers)
//   {"action":"reply","session":"<id>","kind":"hint"|"rephrase"}   a quick reply: fixed text; the first one per question is free
//   {"action":"skip","session":"<id>"}                 move to the next question without answering
//   {"action":"self","session":"<id>"}                 switch this session to self-review (when the AI is busy)
//   {"action":"answer","session":"<id>","text":"..."}  self-review: save the answer to the current question
//   {"action":"rate","session":"<id>","rating":"got"|"partly"|"missed"}   self-review: rate it, go to the next question
//   {"action":"finish","session":"<id>"}               the scorecard (AI-graded, or from the self-review ratings)
//   {"action":"state","session":"<id>"}                the session and its turns (to resume)
//
// AI interviews run like a real one (phase): warmup "tell me about yourself" (q_index -1) -> 3 questions with
// follow-ups -> closing "any questions for me?" (q_index = number of questions) -> scoring. The interviewer has a
// name and a company style (persona). Self-review sessions go straight to the questions.
// How a session runs (mode): 'ai' when an AI provider is set and today's site-wide AI cap is not reached, else 'self'.
// Secrets (Supabase dashboard > Edge Functions > Secrets), all optional:
//   GROQ_API_KEY / GROQ_MODEL, MISTRAL_API_KEY / MISTRAL_MODEL, ANTHROPIC_API_KEY / ANTHROPIC_MODEL   (see logic.js)
//   AI_PROVIDERS            order to try, default "groq,mistral,anthropic"
//   AI_DAILY_CAP            AI interviews per day across all users (protects free quotas), default 40
//   AI_PER_DAY              interviews per user per day; unset or 0 = no daily check (current), 1 = one a day
//   AI_INTERVIEW_UNLIMITED  comma-separated emails with no daily limit (default: the owner)
// Writes use the service role; tables mock_sessions / mock_turns are read-only to users.
// Deploy with verify_jwt off: the function checks the user's token itself (so CORS preflight works).
import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  CORE, LEVELS, N_QUESTIONS, MINUTES, MAX_FOLLOWUPS, QUICK, GRACE_MINUTES, MAX_ANSWER, MAX_TURNS,
  todayIST, htmlToText, pickQuestions, intro, interviewerSystem, TURN_TOOL, turnMessages, shouldMoveOn,
  STYLES, pickPersona, warmupSystem, closingSystem, WARMUP_Q, CLOSING_ASK, CLOSING_END,
  scoringSystem, SCORE_TOOL, scoringMessages, normalizeScorecard, emptyScorecard,
  providerList, requestFor, headersFor, readResponse, jsonModeFailed, turnFromText, RATINGS, selfScorecard,
} from './logic.js'

const SITE = 'https://droidly.io'
const env = (k: string) => Deno.env.get(k) || ''
const UNLIMITED = new Set((env('AI_INTERVIEW_UNLIMITED') || 'cvivek07@gmail.com').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
const DAILY_CAP = Math.max(0, parseInt(env('AI_DAILY_CAP') || '40', 10) || 0)
const PER_DAY = Math.max(0, parseInt(env('AI_PER_DAY') || '0', 10) || 0)   // off for now (V, 25 Dec 2026); set AI_PER_DAY=1 to turn it on
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// question bank and model answers from the live site, cached per instance
let indexCache: Record<string, any> | null = null
const answerCache: Record<string, Record<string, string>> = {}
async function bank() {
  if (!indexCache) indexCache = (await (await fetch(`${SITE}/assets/roadmap-index.json`)).json()).topics
  return indexCache!
}
async function reference(qid: string, topic: string) {
  if (!answerCache[topic]) {
    try { answerCache[topic] = (await (await fetch(`${SITE}/assets/answers/${topic}.json`)).json()).answers || {} } catch { answerCache[topic] = {} }
  }
  return htmlToText(answerCache[topic][qid] || '', 2000)
}

// Ask the AI: each provider in order, one retry on a busy answer, then the next provider. Throws 'busy' if none answers.
// If a provider's JSON mode fails, the same provider is asked again without it and the JSON is read from the text.
async function ask(req: { system: string, messages: any[], tool: any, maxTokens: number }) {
  const providers = providerList(env)
  if (!providers.length) throw new Error('busy')
  for (const p of providers) {
    let plain = false
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 25000)
        const r = await fetch(p.url, { method: 'POST', headers: headersFor(p), body: JSON.stringify(requestFor(p, req, plain)), signal: ctl.signal })
        clearTimeout(timer)
        if (r.ok) {
          const out = readResponse(p, await r.json())
          const input = out.input || (req.tool.name === 'interviewer_turn' ? turnFromText(out.text) : null)
          if (input) return { ...out, input, provider: p.name }
          console.warn('ai-interview: no JSON from', p.name, plain ? '(plain)' : '')
          if (!plain) { plain = true; continue }
        } else {
          const t = await r.text()
          console.warn('ai-interview:', p.name, r.status, t.slice(0, 200))
          if (!plain && jsonModeFailed(r.status, t)) { plain = true; continue }
          if (r.status !== 429 && r.status < 500) break          // bad key or request: try the next provider
        }
      } catch (e) { console.warn('ai-interview:', p.name, String((e as Error).message || e).slice(0, 120)) }
      if (attempt < 2) await new Promise((res) => setTimeout(res, 1200))
    }
  }
  throw new Error('busy')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: au } = token ? await db.auth.getUser(token) : { data: { user: null } }
  const user = au && au.user
  if (!user) return json({ error: 'signin' }, 401)
  const body = await req.json().catch(() => ({}))
  const action = String(body.action || '')

  const load = async (id: string) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null
    const { data } = await db.from('mock_sessions').select('*').eq('id', id).eq('user_id', user.id).maybeSingle()
    return data
  }
  const turnsOf = async (id: string) => (await db.from('mock_turns').select('role,q_index,content,created_at').eq('session_id', id).order('id')).data || []
  const say = (s: any, role: string, content: string, q_index: number) =>
    db.from('mock_turns').insert({ session_id: s.id, user_id: user.id, role, q_index, content })
  const minutesLeft = (s: any) => MINUTES - (Date.now() - new Date(s.started_at).getTime()) / 60000
  const view = (s: any, turns: any[]) => ({
    id: s.id, status: s.status, mode: s.mode || 'ai', phase: s.phase || 'questions', persona: s.persona || null, provider: s.provider, level: s.level, topics: s.topics, q_index: s.q_index,
    total: N_QUESTIONS, started_at: s.started_at, minutes: MINUTES, ratings: s.ratings || {}, followups: s.followups || 0, max_followups: MAX_FOLLOWUPS,
    questions: (s.questions || []).map((q: any) => ({ id: q.id, topic: q.topic, q: q.q })), turns, scorecard: s.scorecard,
  })
  const labels = () => providerList(env).map((p: any) => p.label)

  try {
    if (action === 'config') return json({ ai: providerList(env).length > 0, providers: labels(), perDay: PER_DAY, unlimited: !PER_DAY || UNLIMITED.has(String(user.email || '').toLowerCase()) })

    // ---------------------------------------------------------------- start
    if (action === 'start') {
      const topic = body.topic === 'mixed' || CORE.includes(body.topic) ? body.topic : 'mixed'
      const level = LEVELS.includes(body.level) ? body.level : 'SDE 2'
      const day = todayIST()
      const { data: today } = await db.from('mock_sessions').select('*').eq('user_id', user.id).eq('day', day).neq('status', 'failed').order('started_at', { ascending: false })
      const running = (today || []).find((s: any) => s.status === 'active' && (s.mode === 'self' || minutesLeft(s) > -GRACE_MINUTES))
      if (running) return json({ session: view(running, await turnsOf(running.id)), resumed: true })
      const unlimited = UNLIMITED.has(String(user.email || '').toLowerCase())
      if (PER_DAY && (today || []).length >= PER_DAY && !unlimited) return json({ error: 'limit', last: (today || [])[0].id }, 429)

      // AI when a provider is set and today's AI interviews (all users) are under the cap; otherwise self-review
      let mode = providerList(env).length ? 'ai' : 'self', why = mode === 'self' ? 'no_ai' : ''
      if (mode === 'ai' && DAILY_CAP) {
        const { count } = await db.from('mock_sessions').select('id', { count: 'exact', head: true }).eq('day', day).eq('mode', 'ai')
        if ((count || 0) >= DAILY_CAP && !unlimited) { mode = 'self'; why = 'cap' }
      }
      const { data: past } = await db.from('mock_sessions').select('questions').eq('user_id', user.id).order('started_at', { ascending: false }).limit(30)
      const avoid = new Set<string>(); (past || []).forEach((p: any) => (p.questions || []).forEach((q: any) => avoid.add(q.id)))
      const questions = pickQuestions(await bank(), { topic, level, avoid })
      if (questions.length < N_QUESTIONS) return json({ error: 'no_questions' }, 500)
      const persona = mode === 'ai' ? pickPersona(STYLES[body.style] ? body.style : 'product', body.interviewer) : null
      const { data: s, error } = await db.from('mock_sessions').insert({ user_id: user.id, level, topics: [topic], questions, day, mode, persona, phase: mode === 'ai' ? 'warmup' : 'questions' }).select('*').single()
      if (error) throw error
      if (mode === 'ai') await say(s, 'interviewer', intro(level, topic, questions[0].q, persona), -1)
      return json({ session: view(s, await turnsOf(s.id)), why })
    }

    const s = await load(body.session)
    if (!s) return json({ error: 'not_found' }, 404)
    const qs = s.questions as any[]

    if (action === 'state') return json({ session: view(s, await turnsOf(s.id)) })

    // ---------------------------------------------------------------- switch to self-review (the AI is busy)
    if (action === 'self') {
      if (s.status === 'done') return json({ session: view(s, await turnsOf(s.id)) })
      const turns = await turnsOf(s.id)
      // keep the questions already answered in the chat; start the review at the first question
      const upd: Record<string, unknown> = { mode: 'self', phase: 'questions', status: 'active', q_index: s.status === 'scoring' || s.phase === 'closing' ? 0 : s.q_index, followups: 0 }
      await db.from('mock_sessions').update(upd).eq('id', s.id)
      return json({ session: view({ ...s, ...upd }, turns) })
    }

    // ---------------------------------------------------------------- self-review: answer, then rate
    if (action === 'answer') {
      if (s.mode !== 'self' || s.status !== 'active') return json({ error: 'over' }, 409)
      if (minutesLeft(s) < -GRACE_MINUTES) return json({ error: 'time_up' }, 409)
      const text = String(body.text || '').trim().slice(0, MAX_ANSWER)
      if (!text) return json({ error: 'empty' }, 400)
      const turns = await turnsOf(s.id)
      if (turns.some((t: any) => t.role === 'candidate' && t.q_index === s.q_index)) return json({ ok: true })   // one answer per question
      await say(s, 'candidate', text, s.q_index)
      return json({ ok: true })
    }
    if (action === 'rate' || (action === 'skip' && s.mode === 'self')) {
      if (s.mode !== 'self' || s.status !== 'active') return json({ error: 'over' }, 409)
      const rating = action === 'skip' ? 'skipped' : String(body.rating || '')
      if (!RATINGS[rating as keyof typeof RATINGS]) return json({ error: 'rating' }, 400)
      const ratings = { ...(s.ratings || {}), [s.q_index]: rating }
      const last = s.q_index + 1 >= qs.length
      const upd = { ratings, q_index: last ? s.q_index : s.q_index + 1, status: last ? 'scoring' : 'active' }
      await db.from('mock_sessions').update(upd).eq('id', s.id)
      return json({ q_index: upd.q_index, done: last })
    }

    // ---------------------------------------------------------------- AI mode: reply / skip
    if (action === 'reply' || action === 'skip') {
      if (s.status !== 'active') return json({ error: 'over', session: view(s, await turnsOf(s.id)) }, 409)
      if (minutesLeft(s) < -GRACE_MINUTES) return json({ error: 'time_up' }, 409)
      const turns = await turnsOf(s.id)
      if (turns.filter((t: any) => t.role === 'candidate').length >= MAX_TURNS) return json({ error: 'time_up' }, 409)
      const qi = s.q_index, phase = s.phase || 'questions', persona = s.persona || null
      const at = phase === 'warmup' ? -1 : phase === 'closing' ? qs.length : qi          // q_index the turn is saved under
      let reply = '', move = false, tin = 0, tout = 0, provider = s.provider
      const quick = phase === 'questions' && action === 'reply' ? (QUICK as any)[String(body.kind || '')] : null
      // the first hint or rephrase for a question is free; a second one counts like any answer
      const free = !!quick && !turns.some((t: any) => t.role === 'candidate' && t.q_index === at && t.content === quick.text)
      if (action === 'skip') {
        await say(s, 'candidate', '(skipped)', at)
        reply = phase === 'closing' ? 'No problem.' : phase === 'warmup' ? 'No problem, let\'s go straight into it.' : 'No problem, let\'s move on.'; move = true
      } else {
        const text = quick ? quick.text : String(body.text || '').trim().slice(0, MAX_ANSWER)
        if (!text) return json({ error: 'empty' }, 400)
        const cur = [...turns.filter((t: any) => t.q_index === at), { role: 'candidate', content: text }]
        const system = phase === 'warmup' ? warmupSystem(s.level || 'SDE 2', persona)
          : phase === 'closing' ? closingSystem(s.level || 'SDE 2', persona)
          : interviewerSystem(s.level || 'SDE 2', persona)
        const q = phase === 'warmup' ? { q: WARMUP_Q } : phase === 'closing' ? { q: CLOSING_ASK } : qs[qi]
        const ref = phase === 'questions' ? await reference(qs[qi].id, qs[qi].topic) : ''
        let out
        try {
          out = await ask({ system, tool: TURN_TOOL, maxTokens: 400, messages: turnMessages(q, ref, cur, phase === 'questions' ? s.followups : 0, minutesLeft(s), quick ? quick.note : '') })
        } catch (e) {
          return json({ error: 'busy', keep: text }, 503)        // nothing saved: the page keeps the text so it can be sent again
        }
        await say(s, 'candidate', text, at)
        tin = out.usage.in; tout = out.usage.out; provider = out.provider
        reply = String(out.input.reply || 'Okay.').slice(0, 800)
        move = phase === 'questions' ? (free ? false : shouldMoveOn(out.input.move_on, s.followups)) : true
      }
      let done = false
      const upd: Record<string, unknown> = { tokens_in: s.tokens_in + tin, tokens_out: s.tokens_out + tout, provider }
      if (phase === 'warmup') { reply += `\n\nLet's get into the technical part. First question: ${qs[0].q}`; upd.phase = 'questions'; upd.q_index = 0; upd.followups = 0 }
      else if (phase === 'closing') { reply += '\n\n' + CLOSING_END; upd.status = 'scoring'; done = true }
      else if (!move) { if (!free) upd.followups = s.followups + 1 }
      else if (qi + 1 < qs.length) { reply += `\n\nNext question: ${qs[qi + 1].q}`; upd.q_index = qi + 1; upd.followups = 0 }
      else if (persona && minutesLeft(s) > 1) { reply += '\n\n' + CLOSING_ASK; upd.phase = 'closing' }
      else { reply += '\n\nThat was the last question. Let me put your feedback together.'; upd.q_index = qi; upd.status = 'scoring'; done = true }
      if (minutesLeft(s) <= 0 && !done) { reply += '\n\nWe are out of time, so let\'s stop here. Let me put your feedback together.'; upd.status = 'scoring'; done = true }
      const nextAt = upd.phase === 'closing' ? qs.length : phase === 'closing' ? qs.length : ((upd.q_index as number) ?? qi)
      await db.from('mock_sessions').update(upd).eq('id', s.id)
      await say(s, 'interviewer', reply, nextAt)
      return json({ reply, q_index: (upd.q_index as number) ?? qi, phase: (upd.phase as string) || phase, done, followups: (upd.followups as number) ?? s.followups ?? 0 })
    }

    // ---------------------------------------------------------------- finish
    if (action === 'finish') {
      if (s.status === 'done' && s.scorecard) return json({ scorecard: s.scorecard })
      const turns = await turnsOf(s.id)
      let card
      if (s.mode === 'self') {
        card = selfScorecard(qs, s.ratings || {})
      } else {
        const answered = new Set<number>(turns.filter((t: any) => t.role === 'candidate' && t.content !== '(skipped)' && t.q_index >= 0 && t.q_index < qs.length).map((t: any) => t.q_index))
        if (!answered.size) card = emptyScorecard(qs)
        else {
          const refs = await Promise.all(qs.map((q) => reference(q.id, q.topic)))
          let out
          try {
            out = await ask({ system: scoringSystem(s.level || 'SDE 2'), tool: SCORE_TOOL, maxTokens: 1500, messages: scoringMessages(qs, refs, turns) })
          } catch (e) {
            return json({ error: 'busy' }, 503)                    // the page offers Try again or Score it yourself
          }
          card = { mode: 'ai', provider: out.provider, ...normalizeScorecard(out.input, qs, answered) }
          s.tokens_in += out.usage.in; s.tokens_out += out.usage.out
        }
      }
      await db.from('mock_sessions').update({ status: 'done', scorecard: card, ended_at: new Date().toISOString(), tokens_in: s.tokens_in, tokens_out: s.tokens_out }).eq('id', s.id)
      return json({ scorecard: card })
    }
    return json({ error: 'unknown action' }, 400)
  } catch (e) {
    const msg = String((e as Error).message || e)
    console.error('ai-interview', action, msg)
    return json({ error: 'failed', detail: msg.slice(0, 200) }, 502)
  }
})
