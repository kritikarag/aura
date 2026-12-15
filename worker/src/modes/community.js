// Mode "community": a post, status or reply for the anonymous Wall.
// The Worker checks the sign-in, runs the safety checks, then publishes through Supabase with a secret
// only it knows, so nobody can post around the checks.

import { json } from "../http.js";
import { bump } from "../limits.js";
import { moderate } from "../safety.js";

export async function community(request, env, body, h, day) {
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
