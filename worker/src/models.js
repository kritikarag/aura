// Talking to the models: Workers AI (default), Claude (optional), Gemini (optional, suggestions only),
// plus checking that an answer is the JSON shape we asked for.

// Pull the JSON object out of a reply (models sometimes wrap it in ```json fences) and check its shape.
export function parseReply(text, spec) {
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

// Workers AI models answer in a few shapes; pull the text out of any of them.
export function textOf(res) {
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

export async function askWorkersAI(env, system, msgs) {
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

export async function askClaude(env, system, msgs) {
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

export async function askGemini(env, system, msgs) {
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

// Which model answers: Workers AI by default (free, no key), Claude when PROVIDER is "anthropic".
export const usesClaude = env => env.PROVIDER === "anthropic" || (!env.AI && env.ANTHROPIC_API_KEY);
export const modelName = env =>
  usesClaude(env) ? env.MODEL || "claude-haiku-5-5" : env.MODEL || "@cf/google/gemma-4-26b-a4b-it";
export const askerFor = (env, system) => msgs =>
  usesClaude(env) ? askClaude(env, system, msgs) : askWorkersAI(env, system, msgs);

// Ask, check the answer's shape, and if it's wrong ask once more, showing the model its own reply.
export async function askJSON(ask, msgs, spec, nudge) {
  const text = await ask(msgs);
  if (parseReply(text, spec)) return { text, retried: false };
  const again = await ask([
    ...msgs,
    { role: "assistant", content: String(text).slice(0, 3000) },
    { role: "user", content: nudge },
  ]);
  return { text: parseReply(again, spec) ? again : text, retried: true };
}
