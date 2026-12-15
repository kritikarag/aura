// A stand-in community backend for tests and the preview: same calls as js/community.js, kept in
// this browser only. It copies the real rules closely enough to test the screens: contact details and
// crisis words, 3 reports hide a post, moderators get a queue. Set window.__FAKE_MOD = true first to
// be a moderator; window.__FAKE_SEED = [...] to start with some posts.
(() => {
  const KEY = "fake-community";
  const now = () => new Date().toISOString();
  const id = () => Math.random().toString(36).slice(2, 10);
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch (e) {
      return null;
    }
  };
  const S = load() || {
    posts: (window.__FAKE_SEED || []).map(p => ({ id: id(), author: "other", nickname: "Gentle River", kind: "post", want: 0, theme: null, status: "visible", reports: 0, created_at: now(), ...p })),
    replies: [],
    reactions: [],
    reported: [],
  };
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const CONTACT = /\b[6-9]\d{4}[\s-]?\d{5}\b|@\w{3,}|https?:|insta|whats\s?app/i;
  const CRISIS = /kill myself|want to die|don'?t want to (live|be here)|end it all|suicid/i;
  const UNKIND = /get over it|stop whining|attention seeker/i;
  const pub = p => {
    const { author, reports, ...rest } = p;
    return rest;
  };
  window.__AURA_COMMUNITY = {
    ready: () => true,
    calls: [],
    async feed() {
      const vis = p => p.status === "visible" || p.author === "me" || window.__FAKE_MOD;
      const day = Date.now() - 864e5;
      const posts = S.posts.filter(p => p.kind === "post" && vis(p) && p.status !== "removed").reverse();
      const statuses = S.posts.filter(p => p.kind === "status" && vis(p) && new Date(p.created_at) > day).reverse();
      const ids = new Set([...posts, ...statuses].map(p => p.id));
      const reactions = [];
      for (const r of S.reactions.filter(r => ids.has(r.post_id))) {
        let row = reactions.find(x => x.post_id === r.post_id && x.kind === r.kind);
        if (!row) reactions.push((row = { post_id: r.post_id, kind: r.kind, n: 0, mine: false }));
        row.n++;
        row.mine = row.mine || r.author === "me";
      }
      const replyCounts = {};
      S.replies.filter(r => r.status === "visible").forEach(r => (replyCounts[r.post_id] = (replyCounts[r.post_id] || 0) + 1));
      const mine = S.posts.filter(p => p.author === "me").map(p => p.id);
      return { posts: posts.map(pub), statuses: statuses.map(pub), reactions, mine, replyCounts };
    },
    async replies(postId) {
      return S.replies.filter(r => r.post_id === postId && (r.status === "visible" || r.author === "me")).map(r => ({ ...pub(r), mine: r.author === "me" }));
    },
    async react(postId, kind, on) {
      S.reactions = S.reactions.filter(r => !(r.post_id === postId && r.kind === kind && r.author === "me"));
      if (on) S.reactions.push({ post_id: postId, kind, author: "me" });
      save();
    },
    async report(targetKind, tid, reason) {
      const list = targetKind === "post" ? S.posts : S.replies;
      const x = list.find(p => p.id === tid);
      if (!x || S.reported.includes(tid)) return;
      S.reported.push(tid);
      x.reports = (x.reports || 0) + (window.__FAKE_REPORT_WEIGHT || 1);
      if (x.reports >= 3 && x.status === "visible") x.status = "hidden";
      x.reasons = [...(x.reasons || []), reason];
      save();
    },
    async remove(targetKind, tid) {
      if (targetKind === "post") S.posts = S.posts.filter(p => !(p.id === tid && p.author === "me"));
      else S.replies = S.replies.filter(r => !(r.id === tid && r.author === "me"));
      save();
    },
    async publish(payload) {
      this.calls.push(payload);
      const text = payload.text || "";
      if (CONTACT.test(text)) return { ok: false, reason: "contact" };
      const crisis = CRISIS.test(text);
      if (crisis && payload.action === "reply") return { ok: false, reason: "crisis", crisis: true };
      if (payload.action === "reply" && UNKIND.test(text)) return { ok: false, reason: "unkind" };
      const status = crisis ? "private" : "visible";
      const row = { id: id(), author: "me", nickname: "Quiet Fern", body: text, status, reports: 0, created_at: now() };
      if (payload.action === "reply") S.replies.push({ ...row, post_id: payload.post_id });
      else S.posts.push({ ...row, kind: payload.action, want: payload.want || 0, theme: payload.theme || null });
      save();
      return { ok: true, id: row.id, nickname: row.nickname, status, crisis };
    },
    async isMod() {
      return !!window.__FAKE_MOD;
    },
    async queue() {
      return [
        ...S.posts.filter(p => p.status === "hidden" || (p.reports > 0 && p.status === "visible")).map(p => ({ ...p, target_kind: "post", report_count: p.reports })),
        ...S.replies.filter(r => r.status === "hidden" || (r.reports > 0 && r.status === "visible")).map(r => ({ ...r, target_kind: "reply", report_count: r.reports })),
      ];
    },
    async modSet(targetKind, tid, status) {
      const x = (targetKind === "post" ? S.posts : S.replies).find(p => p.id === tid);
      x.status = status;
      if (status === "visible") x.reports = 0;
      save();
    },
    async ban(targetKind, tid) {
      const x = (targetKind === "post" ? S.posts : S.replies).find(p => p.id === tid);
      S.posts.filter(p => p.author === x.author).forEach(p => (p.status = "removed"));
      S.replies.filter(r => r.author === x.author).forEach(r => (r.status = "removed"));
      save();
    },
  };
})();
