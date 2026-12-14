/* Aura · wall.js
   The Wall: an anonymous community. People share a post or a short status for the day, others react
   ("felt this", "sending strength", "you're not alone") and reply. Everyone appears only as a random
   nickname. Every post and reply is checked by AI before it shows (community.js, worker.js), anything
   reported by 3 people is hidden until a moderator looks, and moderators get a review queue here.
   Hidden while COMMUNITY is false in config.js. */

// Supportive reactions only: no laughing or thumbs-down on someone's hard day.
const REACTS = [
  ["hug", "🫂", "rHug"],
  ["heart", "❤️", "rHeart"],
  ["strength", "💪", "rStrength"],
  ["grow", "🌱", "rGrow"],
  ["pray", "🙏", "rPray"],
  ["feel", "🥺", "rFeel"],
];
const WALL_THEMES = [
  "thFamily",
  "thLonely",
  "thWork",
  "thLove",
  "thAnger",
  "thSleep",
  "thGrief",
  "thVent",
];
const wall = {
  data: null, // last feed from cm.feed()
  loadedAt: 0,
  loading: false,
  err: false,
  open: {}, // postId -> replies (when a post's replies are open)
  replyFor: null, // postId whose reply box is open
  want: 0,
  theme: null,
  filter: null,
  isMod: false,
  queue: null,
  busy: false,
  draft: "", // what's typed in the composer, kept if a post is refused
  stDraft: "",
  repDraft: {},
};
// Keep whatever is typed before the screen redraws.
function wallKeepDrafts() {
  if ($("cmTxt")) wall.draft = $("cmTxt").value;
  if ($("stTxt")) wall.stDraft = $("stTxt").value;
  document
    .querySelectorAll("[id^='rep-']")
    .forEach(el => (wall.repDraft[el.id.slice(4)] = el.value));
}

async function wallLoad(force) {
  if (wall.loading || (!force && wall.data && Date.now() - wall.loadedAt < 60e3)) return;
  wall.loading = true;
  try {
    const [d, mod] = await Promise.all([
      cm.feed(),
      wall.isMod ? true : cm.isMod().catch(() => false),
    ]);
    wall.data = d;
    wall.isMod = mod;
    wall.err = false;
    wall.loadedAt = Date.now();
    if (mod) wall.queue = await cm.queue().catch(() => null);
  } catch (e) {
    wall.err = true;
  }
  wall.loading = false;
  if (tab === "wall" && !view) render();
}

const ago = iso => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60e3));
  return m < 60
    ? t("agoM").replace("{n}", m)
    : m < 1440
      ? t("agoH").replace("{n}", Math.round(m / 60))
      : fmt(new Date(iso).getTime());
};

function wallHTML() {
  const head = `<h1>${t("wall")}</h1><p class="muted">${t("cmIntro")}</p>`;
  if (!cm.ready())
    return (
      head + `<div class="card"><p class="muted" style="margin:0">${t("cmNotSetUp")}</p></div>`
    );
  if (!syncUser && !window.__AURA_COMMUNITY)
    return (
      head +
      `<div class="card"><h3 style="margin-top:0">${t("cmJoinH")}</h3><p class="muted">${t("cmJoinP")}</p>
   <label for="cmEmail">${t("syncEmailL")}</label><div class="row"><input id="cmEmail" type="email" autocomplete="email" inputmode="email" style="flex:1;min-width:160px" value="${esc(syncEmailAddr)}"><button class="primary" data-act="syncEmail" data-from="wall">${t("syncSend")}</button></div>
   <p class="note">${t("cmJoinPriv")}</p></div>` +
      wallRulesHTML()
    );
  if (!wall.data) {
    wallLoad();
    return (
      head +
      `<div class="card"><p class="muted" style="margin:0">${wall.err ? t("cmErr") : t("cmLoading")}</p>${wall.err ? `<button data-act="cmRetry">${t("tryAgain")}</button>` : ""}</div>`
    );
  }
  wallLoad(); // refresh in the background if it's been a minute
  const d = wall.data;
  const mine = new Set(d.mine);
  const rx = {};
  d.reactions.forEach(
    r => ((rx[r.post_id] = rx[r.post_id] || {})[r.kind] = { n: +r.n, mine: r.mine }),
  );
  const posts = wall.filter ? d.posts.filter(p => p.theme === wall.filter) : d.posts;
  return `${head}
  ${wall.isMod ? modQueueHTML() : ""}
  ${statusStripHTML(d.statuses, rx, mine)}
  ${composerCardHTML()}
  <div class="row" style="margin:6px 0 12px"><button class="chip" data-wfilter="" aria-pressed="${!wall.filter}">${t("allThemes")}</button>${WALL_THEMES.map(k => `<button class="chip" data-wfilter="${k}" aria-pressed="${wall.filter === k}">${t(k)}</button>`).join("")}</div>
  ${posts.length ? posts.map(p => postHTML(p, rx[p.id] || {}, mine.has(p.id), d.replyCounts[p.id] || 0)).join("") : `<div class="card"><p class="muted" style="margin:0">${t("cmEmpty")}</p></div>`}
  ${wallRulesHTML()}`;
}

function wallRulesHTML() {
  return `<p class="note" style="margin-top:14px">${t("cmRules")}</p>`;
}

function statusStripHTML(statuses, rx, mine) {
  const myStatus = statuses.find(s => mine.has(s.id));
  return `<div class="card"><h3 style="margin-top:0">${t("stH")}</h3>
  ${myStatus ? `<p style="margin:0 0 8px">${t("stYours")} <strong>${esc(myStatus.body)}</strong>${myStatus.status !== "visible" ? ` <span class="muted">· ${t(myStatus.status === "private" ? "cmOnlyYou" : "cmReview")}</span>` : ""}</p>` : `<div class="row"><input id="stTxt" maxlength="80" placeholder="${t("stPh")}" style="flex:1;min-width:160px" value="${esc(wall.stDraft)}"><button data-act="cmStatus">${t("stShare")}</button></div>`}
  ${
    statuses.filter(s => !mine.has(s.id)).length
      ? `<div class="stlist">${statuses
          .filter(s => !mine.has(s.id))
          .map(
            s =>
              `<div class="st"><small class="muted">${esc(s.nickname)} · ${ago(s.created_at)}</small><p style="margin:2px 0 6px">${esc(s.body)}</p>${reactRowHTML(s.id, rx[s.id] || {}, true)}</div>`,
          )
          .join("")}</div>`
      : `<p class="note" style="margin-bottom:0">${t("stNone")}</p>`
  }</div>`;
}

function composerCardHTML() {
  return `<div class="card"><h3 style="margin-top:0">${t("cmShareH")}</h3>
  <textarea id="cmTxt" maxlength="2000" placeholder="${t("cmPh")}" style="min-height:110px">${esc(wall.draft)}</textarea>
  <div id="cmNames"></div>
  <label>${t("want")}</label><div class="row">${[0, 1, 2].map(i => `<button class="chip" data-cmwant="${i}" aria-pressed="${wall.want === i}">${t("want" + i)}</button>`).join("")}</div>
  <label>${t("cmTheme")}</label><div class="row">${WALL_THEMES.map(k => `<button class="chip" data-cmtheme="${k}" aria-pressed="${wall.theme === k}">${t(k)}</button>`).join("")}</div>
  <p style="margin-top:12px"><button class="primary" data-act="cmPost" ${wall.busy ? "disabled" : ""}>${wall.busy ? t("cmChecking") : t("cmPost")}</button></p>
  <p class="note" style="margin:0">${t("cmPostNote")}</p></div>`;
}

function reactRowHTML(id, r, small) {
  return `<div class="row reacts">${REACTS.map(([k, emoji, label]) => `<button class="react${small ? " sm" : ""}" data-react="${id}:${k}" aria-pressed="${!!(r[k] && r[k].mine)}" aria-label="${esc(t(label))}" title="${esc(t(label))}"><span aria-hidden="true">${emoji}</span>${r[k] && r[k].n ? `<small>${r[k].n}</small>` : ""}</button>`).join("")}</div>`;
}

function postHTML(p, r, isMine, nReplies) {
  const reps = wall.open[p.id];
  const note = p.status === "private" ? t("cmOnlyYou") : p.status === "hidden" ? t("cmReview") : "";
  return `<div class="card post"><small class="muted">${isMine ? t("you") + " · " : esc(p.nickname) + " · "}${ago(p.created_at)}${p.theme ? " · " + t(p.theme) : ""} · ${t("want" + (p.want || 0))}</small>
  ${note ? `<p class="note" style="margin:6px 0 0">${note}</p>` : ""}
  <p style="white-space:pre-wrap">${esc(p.body)}</p>
  ${p.status === "visible" ? reactRowHTML(p.id, r) : ""}
  <div class="row" style="margin-top:6px">${p.status === "visible" ? `<button class="ghost" data-replies="${p.id}">${reps ? t("cmHideReplies") : t("reply") + (nReplies ? ` · ${nReplies}` : "")}</button>` : ""}
   ${isMine ? `<button class="ghost" data-cmdel="post:${p.id}" style="color:var(--coral)">${t("cmDelete")}</button>` : `<button class="ghost" data-cmreport="post:${p.id}">${t("cmReport")}</button>`}</div>
  ${
    reps
      ? `<div class="replies">${reps.length ? reps.map(x => replyHTML(x)).join("") : `<p class="note">${p.want === 0 ? t("noReplies") : t("cmNoReplies")}</p>`}
   ${
     p.want === 0 && !isMine
       ? ""
       : `<textarea id="rep-${p.id}" maxlength="600" style="min-height:80px;margin-top:8px" placeholder="${t("replyPh")}">${esc(wall.repDraft[p.id] || "")}</textarea><p class="note">${t("replyRule")}</p><button class="primary" data-cmreply="${p.id}" ${wall.busy ? "disabled" : ""}>${wall.busy ? t("cmChecking") : t("send")}</button>`
   }</div>`
      : ""
  }</div>`;
}

function replyHTML(x) {
  return `<div class="rep"><small class="muted">${x.mine ? t("you") : esc(x.nickname)} · ${ago(x.created_at)}${x.status === "hidden" ? " · " + t("cmReview") : ""}</small><p style="margin:2px 0 4px;white-space:pre-wrap">${esc(x.body)}</p>
  ${x.mine ? `<button class="ghost sm" data-cmdel="reply:${x.id}:${x.post_id}" style="color:var(--coral)">${t("cmDelete")}</button>` : `<button class="ghost sm" data-cmreport="reply:${x.id}">${t("cmReport")}</button>`}</div>`;
}

function modQueueHTML() {
  const q = wall.queue || [];
  if (!q.length) return `<p class="note" style="margin:0 0 12px">${t("modEmpty")}</p>`;
  return `<div class="card warn"><h3 style="margin-top:0">${t("modH")} · ${q.length}</h3>${
    q.length
      ? q
          .map(
            x =>
              `<div class="rep"><small class="muted">${t(x.target_kind === "post" ? "modPost" : "modReply")} · ${esc(x.nickname)} · ${x.report_count} ${t("modReports")}${x.status === "hidden" ? " · " + t("modHidden") : ""}${x.reasons && x.reasons.length ? " · " + esc(x.reasons.join(", ")) : ""}</small><p style="margin:2px 0 6px;white-space:pre-wrap">${esc(x.body)}</p>
   <div class="row"><button data-mod="${x.target_kind}:${x.id}:visible">${t("modShow")}</button><button data-mod="${x.target_kind}:${x.id}:removed">${t("modRemove")}</button><button class="ghost" data-mod="${x.target_kind}:${x.id}:ban" style="color:var(--coral)">${t("modBan")}</button></div></div>`,
          )
          .join("")
      : `<p class="muted" style="margin:0">${t("modEmpty")}</p>`
  }</div>`;
}

// What the person sees after the Worker's check.
function publishResult(res, what) {
  if (res.crisis) {
    gentleSheet();
    return toast(what === "reply" ? t("cmCrisisReply") : t("cmCrisisPost"));
  }
  if (!res.ok)
    return toast(
      t(
        {
          contact: "blocked",
          unsafe: "cmUnsafe",
          unkind: "cmUnkind",
          banned: "cmBanned",
          daily: "cmDaily",
          limit: "reflectLimitAll",
          signin: "cmSignin",
          gone: "cmGone",
          length: "cmLength",
        }[res.reason] || "cmErr",
      ),
    );
  toast(res.status === "hidden" ? t("cmReview") : t("shared"));
  return true;
}

function reportSheet(target) {
  openSheet(`<h2>${t("cmReportH")}</h2><p class="muted">${t("cmReportP")}</p>
  <div class="row" style="flex-direction:column;align-items:stretch">${["rpUnkind", "rpContact", "rpSpam", "rpDanger", "rpOther"].map(k => `<button data-cmreason="${target}:${k}">${t(k)}</button>`).join("")}</div>
  <button class="ghost" data-act="closeSheet" style="margin-top:10px">${t("cancel")}</button>`);
}

// Taps on the Wall. Returns true when it handled the tap.
async function wallTap(b) {
  const d = b.dataset;
  wallKeepDrafts();
  if (d.act === "cmRetry") return (wallLoad(true), true);
  if (d.wfilter !== undefined) return ((wall.filter = d.wfilter || null), render(), true);
  if (d.cmwant) {
    wall.want = +d.cmwant;
    b.parentElement
      .querySelectorAll("[data-cmwant]")
      .forEach(x => x.setAttribute("aria-pressed", x === b));
    return true;
  }
  if (d.cmtheme) {
    wall.theme = wall.theme === d.cmtheme ? null : d.cmtheme;
    b.parentElement
      .querySelectorAll("[data-cmtheme]")
      .forEach(x => x.setAttribute("aria-pressed", x.dataset.cmtheme === wall.theme));
    return true;
  }
  if (d.react) {
    const [id, kind] = d.react.split(":");
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on); // feels instant; the feed refresh corrects the count
    try {
      await cm.react(id, kind, on);
      await wallLoad(true);
    } catch (e) {
      toast(t("cmErr"));
    }
    return true;
  }
  if (d.replies) {
    const id = d.replies;
    if (wall.open[id]) delete wall.open[id];
    else
      try {
        wall.open[id] = await cm.replies(id);
      } catch (e) {
        toast(t("cmErr"));
      }
    render();
    return true;
  }
  if (d.cmreport) return (reportSheet(d.cmreport), true);
  if (d.cmreason) {
    const [kind, id, reason] = d.cmreason.split(":");
    closeSheet();
    try {
      await cm.report(kind, id, t(reason));
      toast(t("cmReported"));
      if (reason === "rpDanger") gentleSheet();
      await wallLoad(true);
    } catch (e) {
      toast(t("cmErr"));
    }
    return true;
  }
  if (d.cmdel) {
    const [kind, id, postId] = d.cmdel.split(":");
    if (!confirm(t("cmDeleteSure"))) return true;
    try {
      await cm.remove(kind, id);
      if (kind === "reply" && wall.open[postId]) wall.open[postId] = await cm.replies(postId);
      const shared = entries().find(e => e.postId === id); // a journal entry shared as this post
      if (shared)
        update(shared.id, e => {
          e.share = "private";
          delete e.postId;
        });
      await wallLoad(true);
    } catch (e) {
      toast(t("cmErr"));
    }
    return true;
  }
  if (d.mod) {
    const [kind, id, what] = d.mod.split(":");
    if (what === "ban" && !confirm(t("modBanSure"))) return true;
    try {
      if (what === "ban") await cm.ban(kind, id);
      else await cm.modSet(kind, id, what);
      await wallLoad(true);
    } catch (e) {
      toast(t("cmErr"));
    }
    return true;
  }
  const send = async (payload, after) => {
    wallKeepDrafts();
    wall.busy = true;
    render();
    let res;
    try {
      res = await cm.publish(payload);
    } catch (e) {
      res = { ok: false, reason: "error" };
    }
    wall.busy = false;
    const okd = publishResult(res, payload.action) === true;
    if (okd && after) after(res);
    await wallLoad(true);
    render();
  };
  if (d.act === "cmPost") {
    const text = ($("cmTxt").value || "").trim();
    if (!text) return true;
    const names = findNames(text);
    if (names.length && !wall.namesOk) {
      wall.namesOk = true;
      $("cmNames").innerHTML =
        `<div class="card warn" style="margin-top:10px">${esc(t("names").replace("{n}", names.join(", ")))} ${t("cmNamesAgain")}</div>`;
      return true;
    }
    wall.namesOk = false;
    await send({ action: "post", text, want: wall.want, theme: wall.theme }, () => {
      wall.theme = null;
      wall.draft = "";
    });
    return true;
  }
  if (d.act === "cmStatus") {
    const text = ($("stTxt").value || "").trim();
    if (text) await send({ action: "status", text }, () => (wall.stDraft = ""));
    return true;
  }
  if (d.cmreply) {
    const id = d.cmreply;
    const text = ($("rep-" + id).value || "").trim();
    if (!text) return true;
    await send({ action: "reply", text, post_id: id }, async () => {
      delete wall.repDraft[id];
      wall.open[id] = await cm.replies(id);
    });
    return true;
  }
  return false;
}
