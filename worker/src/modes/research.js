// Mode "research": real review papers for a few tags. No AI is used to find them.

import { json } from "../http.js";
import { bump } from "../limits.js";
import { CRISIS } from "../safety.js";
import { forGeneralReader, searchEuropePMC, searchOpenAlex } from "../sources/papers.js";
import { norm } from "../text.js";

export async function research(env, body, h, day, ip) {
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
