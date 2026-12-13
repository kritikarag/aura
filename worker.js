// Aura reflection worker (Cloudflare Workers)
// Returns one AI reflection on a journal entry, or a plain-language explanation of a
// mood questionnaire result. It never stores or logs what people send.
//
// By default it uses Cloudflare Workers AI: free up to a daily allowance, no API key needed,
// and Cloudflare doesn't keep or train on what's sent. Claude is an optional alternative.
//
// Settings (Worker > Settings):
//   Bindings → Workers AI, variable name AI     (needed for the free default)
//   ALLOWED_ORIGIN   (Text)    your site, e.g. https://aura-test-fs5z.netlify.app
//   MODEL            (Text, optional) default: @cf/google/gemma-4-26b-a4b-it
//   PER_USER_DAILY   (Text, optional) default: 10 requests per person per day
//   GLOBAL_DAILY     (Text, optional) default: 250 requests per day in total (stays inside the free allowance)
//   PROVIDER         (Text, optional) "workers-ai" (default) or "anthropic"
//   ANTHROPIC_API_KEY (Secret, only if PROVIDER is "anthropic")
// Optional but recommended: bind a KV namespace as AURA_LIMITS so limits survive restarts.

const RULES = `You are the reflection feature of Aura, a private journaling app for people in India dealing with depression, loneliness and difficult relationships. You are a mirror, not a cheerleader and not a friend.
Rules:
- Reflect back what the person wrote and felt, close to their own words. Validate feelings ("that sounds painful"), but do not confirm interpretations you cannot know from one side of the story (e.g. "they did it on purpose").
- Never minimise real harm. If they describe clear mistreatment, do not doubt them or make it their fault.
- Offer another reading only as a gentle question, never a verdict.
- If the entry shows the WRITER crossing someone's boundary or adding to a conflict (snapping, checking a partner's phone, guilt-tripping, silent treatment, harsh words), name it kindly and constructively: what happened, how it may have landed for the other person, one thing to try next time. Frame it as growth, never blame. If there is nothing like that, leave yourPart empty. Do not invent flaws.
- If the writer describes their own anger at someone, acknowledge the hurt or fear underneath it, name how it may have landed on the other person, and suggest their pause plan (stepping away, breathing, coming back later). Trauma can explain behaviour but never excuses it; say this gently if they justify hurting someone.
- No labels or diagnoses of anyone (no "narcissist", no "you have depression"). No flattery. No "I'm always here for you". You are an AI and can be wrong.
- If the same belief appears in the recent entries too, gently point out the pattern.
- The small step should involve real life where possible: rest, a real person, a listener, or the person's circle.
- If the entry suggests they may be in danger, make the step about reaching Tele-MANAS (14416) or someone they trust, warmly.
- Plain, warm, short sentences. Each field 1-3 sentences.
Return ONLY a JSON object: {"hear":"...","angle":"...","yourPart":"... or empty string","step":"..."}`;

const SCREEN_RULES = `You explain the result of a standard mood questionnaire (PHQ-9 for depression symptoms, GAD-7 for anxiety symptoms) inside Aura, a private wellbeing app for people in India. The score and its band were worked out by fixed rules; you only explain them.
Rules:
- Explain in plain, warm, short sentences what the band means and which answers stood out most (the ones scored 2 or 3).
- This is a screening result, not a diagnosis. Never say the person "has" a condition, and never name any condition other than "symptoms of depression" or "symptoms of anxiety". Do not guess causes.
- Suggest realistic next steps that match the band: for minimal or mild, gentle self-care and checking in again in two weeks; for moderate or higher, talking to a counsellor, doctor or Tele-MANAS (14416, free); for severe, doing that soon.
- If selfHarm is true, start with care: say clearly that thoughts like these deserve support now, and give Tele-MANAS (14416) and 112. Do not ask for details.
- No medicine advice. No flattery. You are an AI and can be wrong.
Return ONLY a JSON object: {"meaning":"2-3 sentences","stoodOut":"1-2 sentences","next":"1-3 sentences"}`;

const mem = new Map(); // fallback counter if no KV is bound

async function bump(env, key, limit) {
  if (env.AURA_LIMITS) {
    const n = parseInt((await env.AURA_LIMITS.get(key)) || "0", 10);
    if (n >= limit) return false;
    await env.AURA_LIMITS.put(key, String(n + 1), { expirationTtl: 60 * 60 * 26 });
    return true;
  }
  const n = mem.get(key) || 0;
  if (n >= limit) return false;
  mem.set(key, n + 1);
  return true;
}

function cors(env, origin) {
  const ok = origin && origin === env.ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": ok ? origin : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

// Workers AI models answer in a few shapes; pull the text out of any of them.
function textOf(res) {
  if (!res) return "";
  if (typeof res === "string") return res;
  if (typeof res.response === "string") return res.response;
  if (res.response && typeof res.response === "object") return JSON.stringify(res.response);
  const c = res.choices && res.choices[0];
  if (c && c.message && typeof c.message.content === "string") return c.message.content;
  if (typeof res.output_text === "string") return res.output_text;
  return "";
}

async function askWorkersAI(env, system, user) {
  const model = env.MODEL || "@cf/google/gemma-4-26b-a4b-it";
  const res = await env.AI.run(model, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    max_tokens: 900,
    temperature: 0.4,
  });
  return textOf(res);
}

async function askClaude(env, system, user) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: env.MODEL || "claude-haiku-5-5",
      max_tokens: 1200,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!r.ok) throw new Error("upstream " + r.status);
  const data = await r.json();
  return (data.content || [])
    .filter(b => b.type === "text")
    .map(b => b.text)
    .join("");
}

function buildScreen(body) {
  const type = body.type === "gad7" ? "GAD-7 (anxiety symptoms)" : "PHQ-9 (depression symptoms)";
  const score = Math.max(0, Math.min(27, parseInt(body.score, 10) || 0));
  const band = String(body.band || "").slice(0, 40);
  const items = Array.isArray(body.items)
    ? body.items
        .slice(0, 9)
        .map(
          i =>
            `- ${String(i.q || "").slice(0, 200)}: ${String(i.a || "").slice(0, 40)} (${parseInt(i.v, 10) || 0})`,
        )
        .join("\n")
    : "";
  const diff = String(body.difficulty || "").slice(0, 60);
  return `Questionnaire: ${type}
Score: ${score} (band: ${band})
selfHarm: ${body.selfHarm === true}
How much these problems get in the way: ${diff || "not answered"}
Answers:
${items}`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const h = cors(env, origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (request.method !== "POST") return json({ error: "method" }, 405, h);
    if (origin !== env.ALLOWED_ORIGIN) return json({ error: "origin" }, 403, h);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "bad request" }, 400, h);
    }
    const lang =
      body.lang === "Hindi (Devanagari script)" ? "Hindi (Devanagari script)" : "English";

    let system, user;
    if (body.mode === "screen") {
      system = SCREEN_RULES;
      user = `Reply in ${lang}.\n\n${buildScreen(body)}`;
    } else {
      const entry = String(body.entry || "")
        .slice(0, 4000)
        .trim();
      if (!entry) return json({ error: "empty" }, 400, h);
      const prompt = String(body.prompt || "").slice(0, 300);
      const recent = String(body.recent || "").slice(0, 1200);
      system = RULES;
      user = `Reply in ${lang}.

Recent earlier entries (for noticing patterns only):
${recent || "(none)"}

Entry to reflect on${prompt ? ` (prompt: "${prompt}")` : ""}:
${entry}`;
    }

    const day = new Date().toISOString().slice(0, 10);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const perUser = parseInt(env.PER_USER_DAILY || "10", 10);
    const global = parseInt(env.GLOBAL_DAILY || "250", 10);
    if (!(await bump(env, `g:${day}`, global))) return json({ error: "limit" }, 429, h);
    if (!(await bump(env, `u:${day}:${ip}`, perUser))) return json({ error: "limit" }, 429, h);

    const useClaude = env.PROVIDER === "anthropic" || (!env.AI && env.ANTHROPIC_API_KEY);
    let text;
    try {
      text = useClaude ? await askClaude(env, system, user) : await askWorkersAI(env, system, user);
    } catch (e) {
      // Running out of the free daily allowance shows up as an error from Workers AI.
      const msg = String((e && e.message) || e);
      if (/limit|quota|neuron|429|capacity/i.test(msg)) return json({ error: "limit" }, 429, h);
      return json({ error: "upstream" }, 502, h);
    }
    if (!text) return json({ error: "empty reply" }, 502, h);
    return json({ text }, 200, h);
  },
};
