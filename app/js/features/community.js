/* Aura · community.js
   Talking to the community backend for the Wall. Reading, reacting, reporting and moderating go
   straight to Supabase (its access rules decide who may do what). Posting and replying go through
   the Worker, which checks every message with AI first; see database/SETUP-COMMUNITY.md.
   Tests and the preview swap in a fake backend by setting window.__AURA_COMMUNITY. */

const cm =
  window.__AURA_COMMUNITY ||
  (() => {
    const db = () => getSb();
    const ok = r => {
      if (r.error) throw r.error;
      return r.data;
    };
    return {
      // The Wall needs the switch on, Supabase set up (for sign-in) and the Worker (for moderation).
      ready: () => COMMUNITY && syncOn() && !!REFLECT_URL,

      // Recent posts, today's statuses, reaction counts, reply counts and which items are mine.
      async feed() {
        const c = await db();
        const since = new Date(Date.now() - 864e5).toISOString();
        const cols = "id,nickname,kind,body,theme,want,status,created_at";
        const [posts, statuses] = await Promise.all([
          c
            .from("posts")
            .select(cols)
            .eq("kind", "post")
            .order("created_at", { ascending: false })
            .limit(60),
          c
            .from("posts")
            .select(cols)
            .eq("kind", "status")
            .gt("created_at", since)
            .order("created_at", { ascending: false })
            .limit(40),
        ]).then(rs => rs.map(ok));
        const ids = [...posts, ...statuses].map(p => p.id);
        if (!ids.length) return { posts, statuses, reactions: [], mine: [], replyCounts: {} };
        const [reactions, mine, reps] = await Promise.all([
          c.rpc("post_reactions", { ids }).then(ok),
          c.rpc("my_items", { ids }).then(ok),
          c.from("replies").select("post_id").in("post_id", ids).then(ok),
        ]);
        const replyCounts = {};
        reps.forEach(r => (replyCounts[r.post_id] = (replyCounts[r.post_id] || 0) + 1));
        return { posts, statuses, reactions, mine: mine.map(m => m.my_items || m), replyCounts };
      },
      async replies(postId) {
        const c = await db();
        const rows = ok(
          await c
            .from("replies")
            .select("id,post_id,nickname,body,status,created_at")
            .eq("post_id", postId)
            .order("created_at", { ascending: true }),
        );
        const mine = rows.length ? ok(await c.rpc("my_items", { ids: rows.map(r => r.id) })) : [];
        return rows.map(r => ({ ...r, mine: mine.map(m => m.my_items || m).includes(r.id) }));
      },
      async react(postId, kind, on) {
        const c = await db();
        if (on) ok(await c.from("reactions").insert({ post_id: postId, kind }));
        else ok(await c.from("reactions").delete().eq("post_id", postId).eq("kind", kind));
      },
      async report(targetKind, id, reason) {
        const c = await db();
        const r = await c
          .from("reports")
          .insert({ target_kind: targetKind, target_id: id, reason });
        if (r.error && r.error.code !== "23505") throw r.error; // 23505: already reported by you
      },
      async remove(targetKind, id) {
        const c = await db();
        ok(
          await c
            .from(targetKind === "post" ? "posts" : "replies")
            .delete()
            .eq("id", id),
        );
      },
      // Posts, replies and statuses go through the Worker's AI check. Returns the Worker's answer:
      // { ok, id, status: "visible" | "hidden" | "private", crisis } or { ok: false, reason }.
      async publish(payload) {
        const c = await db();
        const { data } = await c.auth.getSession();
        const token = data && data.session && data.session.access_token;
        if (!token) return { ok: false, reason: "signin" };
        const r = await fetch(REFLECT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
          body: JSON.stringify({ mode: "community", ...payload }),
        });
        try {
          return await r.json();
        } catch (e) {
          return { ok: false, reason: "error" };
        }
      },
      async isMod() {
        const c = await db();
        const r = await c.from("moderators").select("user_id");
        return !r.error && r.data.length > 0;
      },
      async queue() {
        return ok(await (await db()).rpc("mod_queue"));
      },
      async modSet(targetKind, id, status) {
        ok(await (await db()).rpc("mod_set", { p_kind: targetKind, p_id: id, p_status: status }));
      },
      async ban(targetKind, id) {
        ok(await (await db()).rpc("mod_ban", { p_kind: targetKind, p_id: id }));
      },
    };
  })();
