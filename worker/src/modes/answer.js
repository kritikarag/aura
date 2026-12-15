// The shared last step for reflect, screen and summary: check the daily caps, ask the model for the
// prompt's JSON shape (retrying once), and return the answer with the prompt version and model name.

import { json } from "../http.js";
import { bump, setting } from "../limits.js";
import { askerFor, askJSON, modelName } from "../models.js";
import { PROMPTS } from "../prompts.js";

export async function answer(mode, user, { env, request, h, day, ip }) {
  if (!(await bump(env, `g:${day}`, setting(env, "GLOBAL_DAILY", 250))))
    return json({ error: "limit", scope: "global" }, 429, h);
  // The eval script (evals/eval_reflections.py) can skip the per-person cap with a secret key.
  // It still counts toward the daily total, so it can never push you past the free allowance.
  const isEval = env.EVAL_KEY && request.headers.get("X-Eval-Key") === env.EVAL_KEY;
  if (!isEval && !(await bump(env, `u:${day}:${ip}`, setting(env, "PER_USER_DAILY", 10))))
    return json({ error: "limit", scope: "user" }, 429, h);

  const spec = PROMPTS[mode];
  let text, retried;
  try {
    ({ text, retried } = await askJSON(
      askerFor(env, spec.system),
      [{ role: "user", content: user }],
      spec,
      `That wasn't valid. Reply with ONLY the JSON object, with these fields filled in: ${spec.required.join(", ")}.`,
    ));
  } catch (e) {
    // Running out of the free daily allowance shows up as an error from Workers AI.
    const msg = String((e && e.message) || e);
    if (e && e.shape) return json({ error: "empty reply", shape: e.shape }, 502, h);
    if (/limit|quota|neuron|429|capacity/i.test(msg)) return json({ error: "limit" }, 429, h);
    return json({ error: "upstream" }, 502, h);
  }
  if (!text) return json({ error: "empty reply" }, 502, h);
  return json({ text, prompt: spec.version, model: modelName(env), retried }, 200, h);
}

// Only these two reply languages are allowed, whatever the app sends.
export const replyLang = body =>
  body.lang === "Hindi (Devanagari script)" ? "Hindi (Devanagari script)" : "English";
