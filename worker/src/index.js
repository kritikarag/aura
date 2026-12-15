// Aura Worker (Cloudflare Workers): the entry point. It checks who is calling, then hands the
// request to one mode. Each AI feature lives in its own file in modes/.
//
// It never stores or logs what people send.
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
//   OPENALEX_KEY      (Secret, recommended) free key from openalex.org, for Learn's research papers
// Optional but recommended: bind a KV namespace as AURA_LIMITS so limits survive restarts.

import { cors, ipOf, json } from "./http.js";
import { community } from "./modes/community.js";
import { paperSummary } from "./modes/paperSummary.js";
import { recommend } from "./modes/recommend.js";
import { reflect } from "./modes/reflect.js";
import { research } from "./modes/research.js";
import { screen } from "./modes/screen.js";
import { summary } from "./modes/summary.js";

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
    const ip = ipOf(request);
    const ctx = { env, request, h, day, ip };

    switch (body.mode) {
      case "community":
        return community(request, env, body, h, day);
      case "research":
        return research(env, body, h, day, ip);
      case "paperSummary":
        return paperSummary(env, body, h, day, ip);
      case "recommend":
        return recommend(env, body, h, day, ip);
      case "screen":
        return screen(body, ctx);
      case "summary":
        return summary(body, ctx);
      default:
        return reflect(body, ctx);
    }
  },
};
