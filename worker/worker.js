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
//   EVAL_KEY         (Secret, optional) lets evals/eval_reflections.py skip the per-person cap
// For the community Wall (see database/SETUP-COMMUNITY.md):
//   SUPABASE_URL      (Text)   your Supabase project URL
//   SUPABASE_ANON_KEY (Text)   the anon public key (safe to share; it's in the app too)
//   COMMUNITY_SECRET  (Secret) the same secret you stored in the community_secret table
// For book and article suggestions in Learn:
//   GOOGLE_BOOKS_KEY  (Secret, optional) a Google Books API key; without one, Google's free shared quota is used
//   REC_PROVIDER      (Text, optional) "gemini" to use Google's Gemini free tier for suggestions only
//   GEMINI_API_KEY    (Secret, only with REC_PROVIDER=gemini). Note: Google may use free-tier inputs to improve its products.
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

// ---------- book and article suggestions (Learn) ----------
const RECOMMEND_RULES = `You suggest reading for someone using Aura, a wellbeing journaling app for adults in India. They gave a few topics or tags describing what they're going through.
Suggest 6 real, published books and 5 articles that could genuinely help with those tags.
Books: well-known, widely available titles by credible authors (psychologists, doctors, researchers, respected writers). Prefer books available in India. Include a mix of practical self-help and gentler, story-like reads. No books that promote pseudoscience, miracle cures, or giving up treatment. Give the exact title and the main author's full name, as printed on the cover.
Articles: ONLY pages on these websites: who.int, nhs.uk, nimh.nih.gov, mind.org.uk, apa.org, helpguide.org, mentalhealth.org.uk, nami.org, telemanas.mohfw.gov.in. Give the full URL of a real page you are confident exists.
For each, "why" is ONE warm sentence (max 25 words) on how it relates to the tags. Never diagnose or name a condition the person didn't mention.
Return ONLY JSON: {"books":[{"title":"...","author":"...","why":"..."}],"articles":[{"title":"...","url":"https://...","why":"..."}]}`;

const ARTICLE_SITES = [
  "who.int",
  "nhs.uk",
  "nimh.nih.gov",
  "mind.org.uk",
  "apa.org",
  "helpguide.org",
  "mentalhealth.org.uk",
  "nami.org",
  "telemanas.mohfw.gov.in",
];
const onTrustedSite = url => {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      ARTICLE_SITES.some(d => u.hostname === d || u.hostname.endsWith("." + d))
    );
  } catch {
    return false;
  }
};
const norm = x =>
  String(x || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const stripHtml = x =>
  String(x || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

// Is this suggested book real? Look it up in a book catalogue and only accept a close title + author
// match that has a description. Open Library needs no key; Google Books is used first only when you
// add your own GOOGLE_BOOKS_KEY (without one, Google's shared daily allowance is often used up).
const titleMatches = (found, want) => {
  const f = norm(found),
    w = norm(want).split(" ").slice(0, 6).join(" ");
  return !!f && (f.startsWith(w) || w.startsWith(f));
};
const storeLinks = (title, author) => {
  const q = encodeURIComponent(`${title} ${author}`);
  return {
    amazon: `https://www.amazon.in/s?k=${q}&i=stripbooks`,
    goodreads: `https://www.goodreads.com/search?q=${q}`,
    google: `https://www.google.com/search?tbm=bks&q=${q}`,
  };
};

async function fromOpenLibrary(title, author) {
  const last = norm(author).split(" ").slice(-1)[0];
  const ua = { headers: { "User-Agent": "Aura/1.0 (wellbeing journal; book check)" } };
  const r = await fetch(
    "https://openlibrary.org/search.json?limit=5&fields=key,title,subtitle,author_name,cover_i,first_publish_year&title=" +
      encodeURIComponent(title) +
      "&author=" +
      encodeURIComponent(last),
    ua,
  );
  if (!r.ok) return null;
  const doc = ((await r.json()).docs || []).find(
    d => titleMatches(d.title, title) && (d.author_name || []).some(a => norm(a).includes(last)),
  );
  if (!doc) return null;
  const w = await fetch(`https://openlibrary.org${doc.key}.json`, ua);
  if (!w.ok) return null;
  const work = await w.json();
  const desc = stripHtml(
    typeof work.description === "string" ? work.description : (work.description || {}).value,
  )
    .replace(/\(\[source\][^)]*\)/gi, "")
    .replace(/-{3,}[\s\S]*$/, "") // drop "----------" sections listing other editions
    .trim();
  if (!desc) return null;
  const by = (doc.author_name || [author])[0];
  return {
    title: doc.title + (doc.subtitle ? ": " + doc.subtitle : ""),
    author: (doc.author_name || [author]).slice(0, 2).join(", "),
    summary: desc,
    cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
    year: doc.first_publish_year ? String(doc.first_publish_year) : "",
    links: storeLinks(doc.title, by),
  };
}

async function fromGoogleBooks(env, title, author) {
  const last = norm(author).split(" ").slice(-1)[0];
  const r = await fetch(
    "https://www.googleapis.com/books/v1/volumes?maxResults=5&printType=books&q=" +
      encodeURIComponent(`intitle:${title} inauthor:${last}`) +
      (env.GOOGLE_BOOKS_KEY ? "&key=" + env.GOOGLE_BOOKS_KEY : ""),
  );
  if (!r.ok) return null;
  const hit = ((await r.json()).items || [])
    .map(i => i.volumeInfo || {})
    .find(v => titleMatches(v.title, title) && (v.authors || []).some(a => norm(a).includes(last)));
  if (!hit) return null;
  const desc = stripHtml(hit.description);
  if (!desc) return null;
  const img = hit.imageLinks && (hit.imageLinks.thumbnail || hit.imageLinks.smallThumbnail);
  const by = (hit.authors || [author])[0];
  return {
    title: hit.title + (hit.subtitle ? ": " + hit.subtitle : ""),
    author: (hit.authors || [author]).join(", "),
    summary: desc,
    cover: img ? img.replace(/^http:/, "https:").replace("&edge=curl", "") : null,
    year: (hit.publishedDate || "").slice(0, 4),
    links: {
      ...storeLinks(hit.title, by),
      google: (hit.infoLink || hit.canonicalVolumeLink || storeLinks(hit.title, by).google).replace(
        /^http:/,
        "https:",
      ),
    },
  };
}

async function verifyBook(env, b) {
  const title = String(b.title || "").slice(0, 120),
    author = String(b.author || "").slice(0, 80);
  if (!title || !author) return null;
  const order = env.GOOGLE_BOOKS_KEY
    ? [() => fromGoogleBooks(env, title, author), () => fromOpenLibrary(title, author)]
    : [() => fromOpenLibrary(title, author), () => fromGoogleBooks(env, title, author)];
  for (const look of order) {
    try {
      const found = await look();
      if (found)
        return {
          ...found,
          summary: found.summary.slice(0, 1200),
          why: String(b.why || "").slice(0, 220),
        };
    } catch {
      // try the next catalogue
    }
  }
  return null; // not found anywhere: leave it out rather than show a book we couldn't check
}

// Is this suggested article on a trusted site, and does the page actually load?
async function verifyArticle(a) {
  const url = String(a.url || "");
  if (!onTrustedSite(url)) return null;
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": "AuraLinkCheck/1.0" },
    });
    if (!r.ok || !onTrustedSite(r.url || url)) return null;
    return {
      title: String(a.title || "").slice(0, 160),
      url: r.url || url,
      site: new URL(r.url || url).hostname.replace(/^www\./, ""),
      why: String(a.why || "").slice(0, 220),
    };
  } catch {
    return null;
  }
}

async function askGemini(env, system, msgs) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: msgs.map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1500,
          responseMimeType: "application/json",
        },
      }),
    },
  );
  if (!r.ok) throw new Error("upstream " + r.status);
  const d = await r.json();
  return ((d.candidates || [])[0]?.content?.parts || []).map(p => p.text || "").join("");
}

async function recommend(env, body, h, day, ip) {
  const tags = (Array.isArray(body.tags) ? body.tags : [])
    .map(x => String(x).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 8);
  if (!tags.length) return json({ error: "empty" }, 400, h);
  // Tags that sound like danger get help, not a reading list.
  if (tags.some(x => CRISIS.test(x))) return json({ crisis: true }, 200, h);

  const key = "rec2:" + norm(tags.slice().sort().join("|")).slice(0, 200); // rec2: prompt recommend-v2
  if (env.AURA_LIMITS) {
    const hit = await env.AURA_LIMITS.get(key);
    if (hit) return json({ ...JSON.parse(hit), cached: true }, 200, h);
  }
  const global = parseInt(env.GLOBAL_DAILY || "250", 10);
  const perUser = parseInt(env.PER_USER_DAILY || "10", 10);
  if (!(await bump(env, `g:${day}`, global)))
    return json({ error: "limit", scope: "global" }, 429, h);
  if (!(await bump(env, `r:${day}:${ip}`, perUser)))
    return json({ error: "limit", scope: "user" }, 429, h);

  const msgs = [{ role: "user", content: "Tags: " + tags.join(", ") }];
  let text = "";
  try {
    if (env.REC_PROVIDER === "gemini" && env.GEMINI_API_KEY)
      text = await askGemini(env, RECOMMEND_RULES, msgs);
    else if (env.AI) text = await askWorkersAI(env, RECOMMEND_RULES, msgs);
    else text = await askClaude(env, RECOMMEND_RULES, msgs);
  } catch (e) {
    return json({ error: "upstream" }, 502, h);
  }
  const m = String(text).match(/\{[\s\S]*\}/);
  let out;
  try {
    out = JSON.parse(m[0]);
  } catch {
    return json({ error: "shape" }, 502, h);
  }
  const books = (Array.isArray(out.books) ? out.books : []).slice(0, 8);
  const arts = (Array.isArray(out.articles) ? out.articles : []).slice(0, 6);
  const [vb, va] = await Promise.all([
    Promise.all(books.map(b => verifyBook(env, b))),
    Promise.all(arts.map(a => verifyArticle(a))),
  ]);
  // Drop duplicates (the same book suggested twice under slightly different titles).
  const seen = new Set();
  const goodBooks = vb.filter(b => b && !seen.has(norm(b.title)) && seen.add(norm(b.title)));
  const result = {
    books: goodBooks,
    articles: va.filter(Boolean),
    checked: { books: books.length, articles: arts.length },
    prompt: "recommend-v2",
  };
  if (env.AURA_LIMITS && (result.books.length || result.articles.length))
    await env.AURA_LIMITS.put(key, JSON.stringify(result), { expirationTtl: 86400 });
  return json(result, 200, h);
}

// ---------- research papers (Learn) ----------
// Searching uses no AI: real papers come from OpenAlex (Europe PMC as backup). The AI only writes a
// plain-words summary when someone taps, from the abstract the Worker fetches itself.
const PAPER_RULES = `You explain one research paper in plain words for someone using Aura, a wellbeing journaling app for adults in India. They are not a scientist.
Use ONLY what the abstract below says. Never add findings, numbers or claims that aren't in it. If the abstract doesn't say something, leave it out.
- "studied": who and what the researchers looked at, in 1-2 sentences.
- "found": the main findings, in 2-3 short sentences. Keep the authors' caution ("linked to", "may") rather than making it sound certain.
- "strength": one sentence on how much weight it can carry, from what the abstract shows (a review of many studies, a small or early study, mixed results, limits the authors mention).
- "careful": one sentence reminding that research describes groups of people, not any one person, and isn't advice. Never tell the reader what to do about their health, and never diagnose.
Return ONLY JSON: {"studied":"...","found":"...","strength":"...","careful":"..."}`;

const STOP = new Set(
  "a an and the of to in on for with my me i im feeling feel about at from by or is are be been being".split(
    " ",
  ),
);
// "moving to a new city" -> (moving AND new AND city); tags are joined with OR.
function paperQuery(tags) {
  const parts = tags
    .map(tg =>
      norm(tg)
        .split(" ")
        .filter(w => w.length > 2 && !STOP.has(w))
        .slice(0, 4),
    )
    .filter(ws => ws.length)
    .map(ws => `(${ws.join(" AND ")})`);
  return parts.length ? `TITLE:(${parts.join(" OR ")})` : "";
}
const kindOf = types => {
  const t = (types || []).map(x => String(x).toLowerCase());
  return t.some(x => x.includes("meta-analysis"))
    ? "Meta-analysis"
    : t.some(x => x.includes("systematic"))
      ? "Systematic review"
      : t.some(x => x.includes("review"))
        ? "Review"
        : "Study";
};
const cleanAbstract = a =>
  stripHtml(
    String(a || "")
      .replace(/<h4>/gi, " ")
      .replace(/<\/h4>/gi, ": "),
  )
    .replace(/\s+:/g, ":")
    .slice(0, 3500);

function epmcPaper(x) {
  const abstract = cleanAbstract(x.abstractText);
  if (!abstract || !x.title) return null;
  const urls = ((x.fullTextUrlList || {}).fullTextUrl || [])
    .map(u => u.url)
    .filter(u => /^https:/.test(u));
  return {
    id: `epmc:${x.source}:${x.id}`,
    title: stripHtml(x.title).replace(/\.$/, ""),
    authors:
      String(x.authorString || "").split(",")[0] +
      (String(x.authorString || "").includes(",") ? " et al." : ""),
    journal:
      (x.journalInfo && x.journalInfo.journal && x.journalInfo.journal.title) ||
      x.journalTitle ||
      "",
    year: x.pubYear || "",
    kind: kindOf((x.pubTypeList || {}).pubType),
    openAccess: x.isOpenAccess === "Y",
    cited: x.citedByCount || 0,
    link: x.doi
      ? `https://doi.org/${x.doi}`
      : urls[0] || `https://europepmc.org/article/${x.source}/${x.id}`,
    abstract,
  };
}

async function searchEuropePMC(tags) {
  const q = paperQuery(tags);
  if (!q) return [];
  const query = `${q} AND (PUB_TYPE:"review" OR PUB_TYPE:"systematic-review" OR PUB_TYPE:"meta-analysis") AND HAS_ABSTRACT:y AND PUB_YEAR:[2012 TO 2030] AND LANG:eng`;
  const r = await fetch(
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=12&query=" +
      encodeURIComponent(query),
    { signal: AbortSignal.timeout(25000) }, // Europe PMC often takes 15-25 s
  );
  if (!r.ok) throw new Error("epmc " + r.status);
  return ((await r.json()).resultList || { result: [] }).result.map(epmcPaper).filter(Boolean);
}

function openAlexPaper(w) {
  const inv = w.abstract_inverted_index;
  if (!inv || !w.title) return null;
  const words = [];
  for (const [word, spots] of Object.entries(inv)) for (const i of spots) words[i] = word;
  const abstract = cleanAbstract(words.join(" "));
  if (!abstract) return null;
  const doi = String(w.doi || "").replace(/^https?:\/\/doi\.org\//, "");
  const first = ((w.authorships || [])[0] || {}).author || {};
  return {
    id: `oa:${String(w.id).split("/").pop()}`,
    title: stripHtml(w.title),
    authors: (first.display_name || "") + ((w.authorships || []).length > 1 ? " et al." : ""),
    journal: ((w.primary_location || {}).source || {}).display_name || "",
    year: String(w.publication_year || ""),
    kind: kindOf([
      /meta-analy/i.test(w.title)
        ? "meta-analysis"
        : /systematic/i.test(w.title)
          ? "systematic review"
          : "review",
    ]),
    openAccess: !!(w.open_access && w.open_access.is_oa),
    cited: w.cited_by_count || 0,
    link: doi ? `https://doi.org/${doi}` : String(w.id),
    abstract,
  };
}

// OpenAlex needs a free API key (since Feb 2026). Without one, Cloudflare's shared addresses run out
// of the tiny keyless allowance, so set OPENALEX_KEY as a Secret.
const openAlexAuth = env =>
  "&mailto=aura-app@users.noreply.github.com" +
  (env && env.OPENALEX_KEY ? "&api_key=" + encodeURIComponent(env.OPENALEX_KEY) : "");

// OpenAlex: one title search per tag (fast), merged and ranked by how often they're cited.
async function searchOpenAlex(tags, env) {
  const select =
    "id,title,publication_year,cited_by_count,open_access,primary_location,doi,authorships,abstract_inverted_index";
  const lists = await Promise.all(
    tags.slice(0, 4).map(async tg => {
      const words = norm(tg)
        .split(" ")
        .filter(w => w.length > 2 && !STOP.has(w))
        .slice(0, 4)
        .join(" ");
      if (!words) return [];
      const r = await fetch(
        "https://api.openalex.org/works?per-page=15&filter=type:review,has_abstract:true,from_publication_date:2012-01-01,title.search:" +
          encodeURIComponent(words) +
          "&select=" +
          select +
          openAlexAuth(env),
        { signal: AbortSignal.timeout(10000) },
      );
      if (!r.ok) throw new Error("openalex " + r.status);
      return (await r.json()).results || [];
    }),
  );
  return takeTurns(
    lists.map(l => l.sort((a, b) => (b.cited_by_count || 0) - (a.cited_by_count || 0))),
  )
    .map(openAlexPaper)
    .filter(Boolean);
}

// Each tag's list is ranked by citations; the lists then take turns, so a heavily cited topic
// (burnout) can't crowd out a quieter one (loneliness). Duplicates are dropped.
function takeTurns(lists) {
  const out = [];
  const seen = new Set();
  for (let i = 0; lists.some(l => i < l.length); i++)
    for (const l of lists)
      if (i < l.length && !seen.has(l[i].id)) {
        seen.add(l[i].id);
        out.push(l[i]);
      }
  return out;
}

// Reviews written for one profession (physician burnout, nurses' stress) read oddly to a general
// reader, so they're skipped unless the person's own tags mention that work.
const PROFESSION =
  /\b(physicians?|doctors?|nurs(e|es|ing)|surgeons?|residents|medical students?|clinicians?|health ?care (workers?|professionals?|staff)|dentists?|pharmacists?|midwi(fe|ves)|teachers?|police|military|veterans?|athletes?)\b/i;
const forGeneralReader = (papers, tags) =>
  PROFESSION.test(tags.join(" ")) ? papers : papers.filter(p => !PROFESSION.test(p.title));

async function research(env, body, h, day, ip) {
  const tags = (Array.isArray(body.tags) ? body.tags : [])
    .map(x => String(x).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 8);
  if (!tags.length) return json({ error: "empty" }, 400, h);
  if (tags.some(x => CRISIS.test(x))) return json({ crisis: true }, 200, h);
  const key = "res1:" + norm(tags.slice().sort().join("|")).slice(0, 200);
  if (env.AURA_LIMITS) {
    const hit = await env.AURA_LIMITS.get(key);
    if (hit) return json({ ...JSON.parse(hit), cached: true }, 200, h);
  }
  if (!(await bump(env, `p:${day}:${ip}`, 30)))
    return json({ error: "limit", scope: "user" }, 429, h);
  let papers = [];
  try {
    papers = forGeneralReader(await searchOpenAlex(tags, env), tags);
  } catch {
    papers = [];
  }
  if (papers.length < 3) {
    try {
      const more = forGeneralReader(await searchEuropePMC(tags), tags);
      const seen = new Set(papers.map(p => norm(p.title)));
      papers = papers.concat(more.filter(p => !seen.has(norm(p.title))));
    } catch {
      // both catalogues unavailable: an empty list, not an error
    }
  }
  // The app gets everything but the abstract; the summary step fetches that itself.
  const out = { papers: papers.slice(0, 6).map(({ abstract, ...p }) => p) };
  if (env.AURA_LIMITS && out.papers.length)
    await env.AURA_LIMITS.put(key, JSON.stringify(out), { expirationTtl: 86400 });
  return json(out, 200, h);
}

// Fetch a paper's abstract by its id, so a summary is always grounded in the real paper.
async function paperById(id, env) {
  const m = String(id || "").match(/^epmc:([A-Z]{2,4}):([A-Za-z0-9]+)$|^oa:(W\d+)$/);
  if (!m) return null;
  if (m[3]) {
    const r = await fetch(`https://api.openalex.org/works/${m[3]}?` + openAlexAuth(env).slice(1), {
      signal: AbortSignal.timeout(10000),
    });
    return r.ok ? openAlexPaper(await r.json()) : null;
  }
  const r = await fetch(
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=1&query=" +
      encodeURIComponent(`EXT_ID:${m[2]} AND SRC:${m[1]}`),
    { signal: AbortSignal.timeout(10000) },
  );
  if (!r.ok) return null;
  const x = ((await r.json()).resultList || { result: [] }).result[0];
  return x ? epmcPaper(x) : null;
}

async function paperSummary(env, body, h, day, ip) {
  const key = "sum1:" + String(body.id || "").slice(0, 60);
  if (env.AURA_LIMITS) {
    const hit = await env.AURA_LIMITS.get(key);
    if (hit) return json({ ...JSON.parse(hit), cached: true }, 200, h);
  }
  const paper = await paperById(body.id, env).catch(() => null);
  if (!paper) return json({ error: "notfound" }, 404, h);
  const global = parseInt(env.GLOBAL_DAILY || "250", 10);
  if (!(await bump(env, `g:${day}`, global)))
    return json({ error: "limit", scope: "global" }, 429, h);
  if (!(await bump(env, `s:${day}:${ip}`, 20)))
    return json({ error: "limit", scope: "user" }, 429, h);
  const spec = { required: ["studied", "found", "strength", "careful"] };
  const msgs = [
    {
      role: "user",
      content: `Title: ${paper.title}\nType: ${paper.kind}, ${paper.year}\n\nAbstract:\n${paper.abstract}`,
    },
  ];
  let text;
  try {
    const useClaude = env.PROVIDER === "anthropic" || (!env.AI && env.ANTHROPIC_API_KEY);
    const ask = m =>
      useClaude ? askClaude(env, PAPER_RULES, m) : askWorkersAI(env, PAPER_RULES, m);
    text = await ask(msgs);
    if (!parseReply(text, spec))
      text = await ask([
        ...msgs,
        { role: "assistant", content: String(text).slice(0, 2000) },
        {
          role: "user",
          content: "Reply with ONLY the JSON object with studied, found, strength and careful.",
        },
      ]);
  } catch {
    return json({ error: "upstream" }, 502, h);
  }
  const sum = parseReply(text, spec);
  if (!sum) return json({ error: "shape" }, 502, h);
  const out = { summary: sum, prompt: "paper-v1" };
  if (env.AURA_LIMITS)
    await env.AURA_LIMITS.put(key, JSON.stringify(out), { expirationTtl: 30 * 86400 });
  return json(out, 200, h);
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
    if (body.mode === "research")
      return research(env, body, h, day, request.headers.get("CF-Connecting-IP") || "unknown");
    if (body.mode === "paperSummary")
      return paperSummary(env, body, h, day, request.headers.get("CF-Connecting-IP") || "unknown");
    if (body.mode === "recommend")
      return recommend(env, body, h, day, request.headers.get("CF-Connecting-IP") || "unknown");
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
    // The eval script (evals/eval_reflections.py) can skip the per-person cap with a secret key.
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
