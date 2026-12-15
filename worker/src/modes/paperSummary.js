// Mode "paperSummary": a plain-words summary of one paper. The Worker fetches the abstract itself,
// so the summary can only be grounded in the real paper, never in anything the app sends.

import { json } from "../http.js";
import { bump, setting } from "../limits.js";
import { askerFor, askJSON, parseReply } from "../models.js";
import { PAPER_RULES } from "../prompts.js";
import { paperById } from "../sources/papers.js";

const SPEC = { required: ["studied", "found", "strength", "careful"] };

export async function paperSummary(env, body, h, day, ip) {
  const key = "sum1:" + String(body.id || "").slice(0, 60);
  if (env.AURA_LIMITS) {
    const hit = await env.AURA_LIMITS.get(key);
    if (hit) return json({ ...JSON.parse(hit), cached: true }, 200, h);
  }
  const paper = await paperById(body.id, env).catch(() => null);
  if (!paper) return json({ error: "notfound" }, 404, h);
  if (!(await bump(env, `g:${day}`, setting(env, "GLOBAL_DAILY", 250))))
    return json({ error: "limit", scope: "global" }, 429, h);
  if (!(await bump(env, `s:${day}:${ip}`, 20)))
    return json({ error: "limit", scope: "user" }, 429, h);
  const msgs = [
    {
      role: "user",
      content: `Title: ${paper.title}\nType: ${paper.kind}, ${paper.year}\n\nAbstract:\n${paper.abstract}`,
    },
  ];
  let text;
  try {
    ({ text } = await askJSON(
      askerFor(env, PAPER_RULES),
      msgs,
      SPEC,
      "Reply with ONLY the JSON object with studied, found, strength and careful.",
    ));
  } catch {
    return json({ error: "upstream" }, 502, h);
  }
  const sum = parseReply(text, SPEC);
  if (!sum) return json({ error: "shape" }, 502, h);
  const out = { summary: sum, prompt: "paper-v1" };
  if (env.AURA_LIMITS)
    await env.AURA_LIMITS.put(key, JSON.stringify(out), { expirationTtl: 30 * 86400 });
  return json(out, 200, h);
}
