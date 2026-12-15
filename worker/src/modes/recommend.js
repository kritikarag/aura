// Mode "recommend": books and articles for a few tags. The AI suggests; code checks every
// suggestion against real catalogues and trusted sites, and only verified ones reach the app.

import { json } from "../http.js";
import { bump } from "../limits.js";
import { askClaude, askGemini, askWorkersAI } from "../models.js";
import { RECOMMEND_RULES } from "../prompts.js";
import { CRISIS } from "../safety.js";
import { verifyArticle } from "../sources/articles.js";
import { verifyBook } from "../sources/books.js";
import { norm } from "../text.js";

export async function recommend(env, body, h, day, ip) {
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
