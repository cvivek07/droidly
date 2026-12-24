// ai-interview: the AI mock interviewer (phase 1: a 15-minute text round on Android concepts).
//
// POST, signed in (Authorization: Bearer <user access token>), JSON body:
//   {"action":"start","topic":"mixed"|"<topic id>","level":"SDE 1"|"SDE 2"|"SDE 3"|"Staff"}
//        -> today's session (resumed if one is running), or 429 {error:"limit"} after one a day
//   {"action":"reply","session":"<id>","text":"..."}   -> the interviewer's next message
//   {"action":"skip","session":"<id>"}                 -> move to the next question without answering
//   {"action":"finish","session":"<id>"}               -> grade the interview, returns the scorecard
//   {"action":"state","session":"<id>"}                -> the session and its turns (to resume)
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   ANTHROPIC_API_KEY        from console.anthropic.com (required)
//   ANTHROPIC_MODEL          optional, default claude-sonnet-5-5
//   AI_INTERVIEW_UNLIMITED   optional, comma-separated emails with no daily limit (default: the owner)
// Writes use the service role; tables mock_sessions / mock_turns are read-only to users (migration 20261224160000).
// Deploy with verify_jwt off: the function checks the user's token itself (so CORS preflight works).
import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  CORE, LEVELS, N_QUESTIONS, MAX_FOLLOWUPS, MINUTES, GRACE_MINUTES, MAX_ANSWER, MAX_TURNS, TOPIC_NAMES,
  todayIST, htmlToText, pickQuestions, intro, interviewerSystem, TURN_TOOL, turnMessages, shouldMoveOn,
  scoringSystem, SCORE_TOOL, scoringMessages, normalizeScorecard, emptyScorecard,
} from './logic.js'

const SITE = 'https://droidly.io'
const MODEL = Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5'
const UNLIMITED = new Set((Deno.env.get('AI_INTERVIEW_UNLIMITED') || 'cvivek07@gmail.com').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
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
  return htmlToText(answerCache[topic][qid] || '', 2500)
}

async function claude(body: Record<string, unknown>) {
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) throw new Error('not_configured')
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, ...body }),
    })
    if (r.ok) {
      const d = await r.json()
      const tool = (d.content || []).find((c: any) => c.type === 'tool_use')
      return { input: tool ? tool.input : null, usage: d.usage || {} }
    }
    if (r.status !== 429 && r.status < 500) throw new Error('claude_' + r.status + ': ' + (await r.text()).slice(0, 300))
    await new Promise((res) => setTimeout(res, 1500))
  }
  throw new Error('claude_unavailable')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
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
    id: s.id, status: s.status, level: s.level, topics: s.topics, q_index: s.q_index, total: N_QUESTIONS, started_at: s.started_at,
    minutes: MINUTES, questions: (s.questions || []).map((q: any) => ({ id: q.id, topic: q.topic, q: q.q })), turns, scorecard: s.scorecard,
  })

  try {
    // ---------------------------------------------------------------- start
    if (action === 'start') {
      if (!Deno.env.get('ANTHROPIC_API_KEY')) return json({ error: 'not_configured' }, 503)
      const topic = body.topic === 'mixed' || CORE.includes(body.topic) ? body.topic : 'mixed'
      const level = LEVELS.includes(body.level) ? body.level : 'SDE 2'
      const day = todayIST()
      const { data: today } = await db.from('mock_sessions').select('*').eq('user_id', user.id).eq('day', day).neq('status', 'failed').order('started_at', { ascending: false })
      const running = (today || []).find((s: any) => s.status === 'active' && minutesLeft(s) > -GRACE_MINUTES)
      if (running) return json({ session: view(running, await turnsOf(running.id)), resumed: true })
      const unlimited = UNLIMITED.has(String(user.email || '').toLowerCase())
      if ((today || []).length >= 1 && !unlimited) return json({ error: 'limit', last: (today || [])[0].id }, 429)

      const { data: past } = await db.from('mock_sessions').select('questions').eq('user_id', user.id).order('started_at', { ascending: false }).limit(30)
      const avoid = new Set<string>(); (past || []).forEach((p: any) => (p.questions || []).forEach((q: any) => avoid.add(q.id)))
      const questions = pickQuestions(await bank(), { topic, level, avoid })
      if (questions.length < N_QUESTIONS) return json({ error: 'no_questions' }, 500)
      const { data: s, error } = await db.from('mock_sessions').insert({ user_id: user.id, level, topics: [topic], questions, day }).select('*').single()
      if (error) throw error
      await say(s, 'interviewer', intro(level, topic, questions[0].q), 0)
      return json({ session: view(s, await turnsOf(s.id)) })
    }

    const s = await load(body.session)
    if (!s) return json({ error: 'not_found' }, 404)

    if (action === 'state') return json({ session: view(s, await turnsOf(s.id)) })

    // ---------------------------------------------------------------- reply / skip
    if (action === 'reply' || action === 'skip') {
      if (s.status !== 'active') return json({ error: 'over', session: view(s, await turnsOf(s.id)) }, 409)
      if (minutesLeft(s) < -GRACE_MINUTES) return json({ error: 'time_up' }, 409)
      const turns = await turnsOf(s.id)
      if (turns.filter((t: any) => t.role === 'candidate').length >= MAX_TURNS) return json({ error: 'time_up' }, 409)
      const qi = s.q_index
      const qs = s.questions as any[]
      let reply: string, move: boolean, tin = 0, tout = 0
      if (action === 'skip') {
        await say(s, 'candidate', '(skipped)', qi)
        reply = 'No problem, let\'s move on.'; move = true
      } else {
        const text = String(body.text || '').trim().slice(0, MAX_ANSWER)
        if (!text) return json({ error: 'empty' }, 400)
        await say(s, 'candidate', text, qi)
        const cur = [...turns.filter((t: any) => t.q_index === qi), { role: 'candidate', content: text }]
        const ref = await reference(qs[qi].id, qs[qi].topic)
        const out = await claude({
          max_tokens: 400, system: interviewerSystem(s.level || 'SDE 2'), tools: [TURN_TOOL], tool_choice: { type: 'tool', name: TURN_TOOL.name },
          messages: turnMessages(qs[qi], ref, cur, s.followups, minutesLeft(s)),
        })
        tin = out.usage.input_tokens || 0; tout = out.usage.output_tokens || 0
        reply = String((out.input && out.input.reply) || 'Okay.').slice(0, 800)
        move = shouldMoveOn(out.input && out.input.move_on, s.followups)
      }
      let done = false, upd: Record<string, unknown> = { tokens_in: s.tokens_in + tin, tokens_out: s.tokens_out + tout }
      if (!move) { upd.followups = s.followups + 1 }
      else if (qi + 1 < qs.length) { reply += `\n\nNext question: ${qs[qi + 1].q}`; upd.q_index = qi + 1; upd.followups = 0 }
      else { reply += '\n\nThat was the last question. Let me put your feedback together.'; upd.q_index = qi; upd.status = 'scoring'; done = true }
      if (minutesLeft(s) <= 0 && !done) { reply += '\n\nWe are out of time, so let\'s stop here. Let me put your feedback together.'; upd.status = 'scoring'; done = true }
      await db.from('mock_sessions').update(upd).eq('id', s.id)
      await say(s, 'interviewer', reply, (upd.q_index as number) ?? qi)
      return json({ reply, q_index: (upd.q_index as number) ?? qi, done })
    }

    // ---------------------------------------------------------------- finish
    if (action === 'finish') {
      if (s.status === 'done' && s.scorecard) return json({ scorecard: s.scorecard })
      const turns = await turnsOf(s.id)
      const qs = s.questions as any[]
      const answered = new Set<number>(turns.filter((t: any) => t.role === 'candidate' && t.content !== '(skipped)').map((t: any) => t.q_index))
      let card
      if (!answered.size) card = emptyScorecard(qs)
      else {
        const refs = await Promise.all(qs.map((q) => reference(q.id, q.topic)))
        const out = await claude({
          max_tokens: 1500, system: scoringSystem(s.level || 'SDE 2'), tools: [SCORE_TOOL], tool_choice: { type: 'tool', name: SCORE_TOOL.name },
          messages: scoringMessages(qs, refs, turns),
        })
        if (!out.input) throw new Error('no_scorecard')
        card = normalizeScorecard(out.input, qs, answered)
        s.tokens_in += out.usage.input_tokens || 0; s.tokens_out += out.usage.output_tokens || 0
      }
      await db.from('mock_sessions').update({ status: 'done', scorecard: card, ended_at: new Date().toISOString(), tokens_in: s.tokens_in, tokens_out: s.tokens_out }).eq('id', s.id)
      return json({ scorecard: card })
    }
    return json({ error: 'unknown action' }, 400)
  } catch (e) {
    const msg = String((e as Error).message || e)
    if (msg === 'not_configured') return json({ error: 'not_configured' }, 503)
    console.error('ai-interview', action, msg)
    return json({ error: 'failed', detail: msg.slice(0, 200) }, 502)
  }
})
