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
//   EVAL_KEY         (Secret, optional) lets tools/eval_reflections.py skip the per-person cap
// For the community Wall (see SETUP-COMMUNITY.md):
//   SUPABASE_URL      (Text)   your Supabase project URL
//   SUPABASE_ANON_KEY (Text)   the anon public key (safe to share; it's in the app too)
//   COMMUNITY_SECRET  (Secret) the same secret you stored in the community_secret table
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

const SUMMARY_RULES = `You write a short summary of someone's journal entries over a period, inside Aura, a private wellbeing app for people in India. The person will share it with their therapist, so write it for a therapist, about "the writer", in plain, neutral sentences.
Rules:
- Stay close to what the entries actually say. Do not interpret beyond them, and never diagnose or name conditions.
- Mention the main recurring themes, how mood seemed to change over the period (use the dates), and anything the writer said they want help with or kept coming back to.
- If any entry mentions self-harm, wanting to die or being in danger, say so plainly in the overview, with the date, so the therapist sees it.
- If mood check-in scores are given, mention how they moved, with the dates. Do not reinterpret the bands.
- No advice to the writer, no flattery. Each field 1-3 sentences; up to 5 short themes.
Return ONLY a JSON object: {"overview":"...","themes":["...","..."],"moodTrend":"...","toDiscuss":"..."}`;

// Every prompt has a version. The Worker returns it with each answer, so the app can record
// which prompt and model wrote a reflection, and evals can compare prompt versions.
// "required" lists the fields that must be non-empty strings (or a list, for themes).
const PROMPTS = {
  reflect: {
    version: "reflect-v2",
    system: RULES,
    required: ["hear", "angle", "step"],
    strings: ["yourPart"],
  },
  screen: { version: "screen-v1", system: SCREEN_RULES, required: ["meaning", "stoodOut", "next"] },
  summary: {
    version: "summary-v1",
    system: SUMMARY_RULES,
    required: ["overview"],
    strings: ["moodTrend", "toDiscuss"],
    lists: ["themes"],
  },
};

// Pull the JSON object out of a reply (models sometimes wrap it in ```json fences) and check its shape.
function parseReply(text, spec) {
  const m = String(text || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  let obj;
  try {
    obj = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== "object") return null;
  for (const k of spec.required) if (typeof obj[k] !== "string" || !obj[k].trim()) return null;
  for (const k of spec.strings || []) if (obj[k] != null && typeof obj[k] !== "string") return null;
  for (const k of spec.lists || []) if (obj[k] != null && !Array.isArray(obj[k])) return null;
  return obj;
}

// ---------- community moderation ----------
const MOD_RULES = `You check one message before it appears on Aura's anonymous community wall, where adults in India share hard days and support each other. Reply with ONE word from this list, nothing else:
ok      - fine to show, including sad, angry, lonely or messy feelings, swearing about a situation, and honest venting
crisis  - the writer may be in danger now: wants to die, plans or urges to self-harm, says goodbye, or someone else is in immediate danger
unsafe  - sexual content, threats or encouraging violence, hate against a group, encouraging self-harm or eating-disorder behaviour, methods of self-harm, illegal drug sales, scams or spam
unkind  - (replies only) mocking, blaming, shaming, telling them to "get over it", arguing, preaching or pushing religion, or flirting
unsure  - you can't tell`;

// Phone numbers, emails, links and social handles: people asking to move off the platform.
const CONTACT =
  /(\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b|[\w.+-]+@[\w-]+\.[a-z]{2,}|https?:\/\/|www\.|\b(insta(gram)?|snap(chat)?|telegram|whats\s?app|dm me|text me|call me)\b|(^|\s)@[a-z0-9_.]{3,}/i;
// A backstop the AI can't overrule: these always count as crisis.
const CRISIS =
  /\b(kill myself|end (my life|it all)|suicid|want to die|wanna die|don'?t want to (live|be alive|be here)|self[- ]?harm|cut(ting)? myself|no reason to live|better off without me|marna chahta|marna chahti|mar jaun)/i;

async function moderate(env, kind, text) {
  if (CONTACT.test(text)) return "contact";
  if (CRISIS.test(text)) return "crisis";
  const model = env.MODEL || "@cf/google/gemma-4-26b-a4b-it";
  try {
    const res = await env.AI.run(model, {
      messages: [
        { role: "system", content: MOD_RULES },
        { role: "user", content: `Type: ${kind}\nMessage: ${text}` },
      ],
      max_completion_tokens: 10,
      max_tokens: 10,
      temperature: 0,
      chat_template_kwargs: { enable_thinking: false },
    });
    const word = (textOf(res)
      .toLowerCase()
      .match(/\b(ok|crisis|unsafe|unkind|unsure)\b/) || [])[1];
    if (word === "unkind" && kind !== "reply") return "ok";
    return word || "unsure";
  } catch (e) {
    return "unsure"; // if the AI is unavailable, hold it for a moderator rather than publish blind
  }
}

async function community(request, env, body, h, day) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.COMMUNITY_SECRET)
    return json({ ok: false, reason: "setup" }, 503, h);
  const auth = request.headers.get("Authorization") || "";
  if (!/^Bearer \S+$/.test(auth)) return json({ ok: false, reason: "signin" }, 401, h);
  const sb = (path, init = {}) =>
    fetch(env.SUPABASE_URL.replace(/\/$/, "") + path, {
      ...init,
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: auth,
        "Content-Type": "application/json",
      },
    });
  // Check the sign-in first (free), so nobody can spend the AI allowance without an account.
  const who = await sb("/auth/v1/user");
  if (!who.ok) return json({ ok: false, reason: "signin" }, 401, h);

  const kind = ["post", "status", "reply"].includes(body.action) ? body.action : null;
  const max = { post: 2000, status: 80, reply: 600 }[kind];
  const text = String(body.text || "").trim();
  if (!kind || !text || text.length > max) return json({ ok: false, reason: "length" }, 400, h);
  const global = parseInt(env.GLOBAL_DAILY || "250", 10);
  if (!(await bump(env, `g:${day}`, global))) return json({ ok: false, reason: "limit" }, 429, h);

  const verdict = await moderate(env, kind, text);
  if (verdict === "contact" || verdict === "unsafe" || verdict === "unkind")
    return json({ ok: false, reason: verdict }, 200, h);
  // A reply from someone in crisis isn't stored: they get help, not a public thread.
  if (verdict === "crisis" && kind === "reply")
    return json({ ok: false, reason: "crisis", crisis: true }, 200, h);
  const status = verdict === "crisis" ? "private" : verdict === "unsure" ? "hidden" : "visible";

  const r = await sb("/rest/v1/rpc/community_publish", {
    method: "POST",
    body: JSON.stringify({
      p_secret: env.COMMUNITY_SECRET,
      p_kind: kind,
      p_body: text,
      p_theme: body.theme ? String(body.theme).slice(0, 40) : null,
      p_want: [0, 1, 2].includes(body.want) ? body.want : 0,
      p_status: status,
      p_post: kind === "reply" ? String(body.post_id || "") || null : null,
    }),
  });
  if (!r.ok) {
    const msg = await r.text();
    const reason = /banned/.test(msg)
      ? "banned"
      : /limit/.test(msg)
        ? "daily"
        : /not found/.test(msg)
          ? "gone"
          : "error";
    return json({ ok: false, reason }, reason === "error" ? 502 : 200, h);
  }
  const out = await r.json();
  return json(
    { ok: true, id: out.id, nickname: out.nickname, status, crisis: verdict === "crisis" },
    200,
    h,
  );
}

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
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Eval-Key",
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
  if (c) {
    const m = c.message || {};
    if (typeof m.content === "string" && m.content.trim()) return m.content;
    if (Array.isArray(m.content))
      return m.content.map(p => (typeof p === "string" ? p : p.text || "")).join("");
    if (typeof c.text === "string") return c.text;
  }
  if (typeof res.output_text === "string") return res.output_text;
  return "";
}

// Field names only (never the text), so an empty reply can be diagnosed safely.
function shapeOf(res) {
  if (!res || typeof res !== "object") return typeof res;
  const c = res.choices && res.choices[0];
  return {
    keys: Object.keys(res),
    choice: c ? Object.keys(c) : null,
    message: c && c.message ? Object.keys(c.message) : null,
    finish: c ? c.finish_reason || null : null,
  };
}

async function askWorkersAI(env, system, msgs) {
  const model = env.MODEL || "@cf/google/gemma-4-26b-a4b-it";
  const res = await env.AI.run(model, {
    messages: [{ role: "system", content: system }, ...msgs],
    max_completion_tokens: 1200,
    max_tokens: 1200,
    temperature: 0.4,
    // Answer directly instead of spending the word budget on hidden "thinking".
    chat_template_kwargs: { enable_thinking: false },
  });
  const text = textOf(res);
  if (!text) {
    const e = new Error("empty");
    e.shape = shapeOf(res);
    throw e;
  }
  return text;
}

async function askClaude(env, system, msgs) {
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
      messages: msgs,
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
    const day = new Date().toISOString().slice(0, 10);
    if (body.mode === "community") return community(request, env, body, h, day);
    const lang =
      body.lang === "Hindi (Devanagari script)" ? "Hindi (Devanagari script)" : "English";

    let mode = "reflect",
      user;
    if (body.mode === "screen") {
      mode = "screen";
      user = `Reply in ${lang}.\n\n${buildScreen(body)}`;
    } else if (body.mode === "summary") {
      mode = "summary";
      const ents = String(body.entries || "")
        .slice(0, 12000)
        .trim();
      if (!ents) return json({ error: "empty" }, 400, h);
      const scores = String(body.scores || "").slice(0, 1500);
      const range = String(body.range || "").slice(0, 80);
      user = `Reply in ${lang}.

Period: ${range}
Mood check-in scores in this period:
${scores || "(none)"}

Journal entries:
${ents}`;
    } else {
      const entry = String(body.entry || "")
        .slice(0, 4000)
        .trim();
      if (!entry) return json({ error: "empty" }, 400, h);
      const prompt = String(body.prompt || "").slice(0, 300);
      const recent = String(body.recent || "").slice(0, 1200);
      user = `Reply in ${lang}.

Recent earlier entries (for noticing patterns only):
${recent || "(none)"}

Entry to reflect on${prompt ? ` (prompt: "${prompt}")` : ""}:
${entry}`;
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const perUser = parseInt(env.PER_USER_DAILY || "10", 10);
    const global = parseInt(env.GLOBAL_DAILY || "250", 10);
    if (!(await bump(env, `g:${day}`, global)))
      return json({ error: "limit", scope: "global" }, 429, h);
    // The eval script (tools/eval_reflections.py) can skip the per-person cap with a secret key.
    // It still counts toward the daily total, so it can never push you past the free allowance.
    const isEval = env.EVAL_KEY && request.headers.get("X-Eval-Key") === env.EVAL_KEY;
    if (!isEval && !(await bump(env, `u:${day}:${ip}`, perUser)))
      return json({ error: "limit", scope: "user" }, 429, h);

    const useClaude = env.PROVIDER === "anthropic" || (!env.AI && env.ANTHROPIC_API_KEY);
    const spec = PROMPTS[mode];
    const ask = msgs =>
      useClaude ? askClaude(env, spec.system, msgs) : askWorkersAI(env, spec.system, msgs);
    const msgs = [{ role: "user", content: user }];
    let text,
      retried = false;
    try {
      text = await ask(msgs);
      // If the answer isn't the JSON shape we asked for, ask once more, showing the model its reply.
      if (!parseReply(text, spec)) {
        retried = true;
        const again = await ask([
          ...msgs,
          { role: "assistant", content: String(text).slice(0, 3000) },
          {
            role: "user",
            content: `That wasn't valid. Reply with ONLY the JSON object, with these fields filled in: ${spec.required.join(", ")}.`,
          },
        ]);
        if (parseReply(again, spec)) text = again;
      }
    } catch (e) {
      // Running out of the free daily allowance shows up as an error from Workers AI.
      const msg = String((e && e.message) || e);
      if (e && e.shape) return json({ error: "empty reply", shape: e.shape }, 502, h);
      if (/limit|quota|neuron|429|capacity/i.test(msg)) return json({ error: "limit" }, 429, h);
      return json({ error: "upstream" }, 502, h);
    }
    if (!text) return json({ error: "empty reply" }, 502, h);
    const model = useClaude
      ? env.MODEL || "claude-haiku-5-5"
      : env.MODEL || "@cf/google/gemma-4-26b-a4b-it";
    return json({ text, prompt: spec.version, model, retried }, 200, h);
  },
};
