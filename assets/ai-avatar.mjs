/* The 3D interviewer (28 Dec 2026): a free, open-source talking avatar (TalkingHead, MIT, in /assets/vendor/talkinghead)
   with a CC0 MakeHuman/MPFB model restyled as "Priya" (/assets/interviewers/priya.glb). Lips follow the words the
   browser voice is saying; there is no paid voice or video service. Loaded only when an AI interview call starts.
   Used by assets/ai-interview.js through window.DroidlyAvatar. */
import { TalkingHead } from '/assets/vendor/talkinghead/talkinghead.mjs?v=4bd98fd2';

let head = null, box = null, loading = null;
const SR = 22050;

function silence(ms) {
  const ctx = head.audioCtx, n = Math.max(1, Math.round(SR * ms / 1000));
  return ctx.createBuffer(1, n, SR);
}
// words of a sentence spread over ms, longer words take longer
function timeline(text, ms) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const total = words.reduce((s, w) => s + w.length + 2, 0) || 1;
  let t = 0; const wtimes = [], wdurations = [];
  words.forEach((w) => { const d = ms * (w.length + 2) / total; wtimes.push(Math.round(t)); wdurations.push(Math.round(d * 0.9)); t += d; });
  return { words, wtimes, wdurations };
}

const api = {
  ready: false,
  get head() { return head; },
  // host: the element to draw in. Resolves true when the avatar is showing, false if it can't be shown here.
  mount(host, url) {
    if (loading) { if (box && host && box.parentNode !== host) host.appendChild(box); return loading; }
    loading = (async () => {
      const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      box = document.createElement('div'); box.className = 'ai-3d'; host.appendChild(box);
      const narrow = (host.clientWidth || window.innerWidth) < 600;   // phones: move her left of your camera tile
      head = new TalkingHead(box, {
        ttsEndpoint: null, lipsyncModules: ['en'], lipsyncLang: 'en', cameraView: 'head', cameraDistance: narrow ? 1.5 : 1.2, cameraY: 0.75, cameraX: narrow ? -0.55 : 0,
        cameraRotateEnable: false, modelFPS: 30, modelPixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        avatarIdleEyeContact: 0.6, avatarIdleHeadMove: 0.4, avatarSpeakingEyeContact: 0.75, avatarSpeakingHeadMove: 0.6,
        lightAmbientIntensity: 2.6, lightDirectColor: 0xffe6cc, lightDirectIntensity: 14, lightDirectPhi: 1.1, lightDirectTheta: 2.2,
      });
      await head.showAvatar({ url, body: 'F', avatarMood: 'neutral', lipsyncLang: 'en' });
      api.ready = true;
      return true;
    })().catch((e) => { console.warn('avatar:', e && e.message); if (box) box.remove(); box = null; head = null; return false; });
    return loading;
  },
  resume() { if (head && head.audioCtx && head.audioCtx.state !== 'running') head.audioCtx.resume().catch(() => {}); },
  // a whole sentence, spread over about ms (used when the browser does not report word timings)
  sentence(text, ms) { if (!api.ready) return; api.resume(); head.speakAudio({ audio: silence(ms + 200), ...timeline(text, ms) }, { isRaw: true }); },
  // one word, as the browser voice reaches it
  word(w, ms) { if (!api.ready || !w) return; api.resume(); head.speakAudio({ audio: silence(ms + 60), words: [w], wtimes: [0], wdurations: [ms] }, { isRaw: true }); },
  stop() { if (api.ready) { try { head.stopSpeaking(); } catch (e) { /* ignore */ } } },
  look() { if (api.ready) head.lookAtCamera(1500); },
  mood(m) { if (api.ready) { try { head.setMood(m); } catch (e) { /* ignore */ } } },
  pause() { if (api.ready) head.stop(); },
  play() { if (api.ready) head.start(); },
};
window.DroidlyAvatar = api;
export default api;
