/* Aura · wall.js
   The Wall (community preview). Hidden while COMMUNITY is false. */

let replyOpen = null,
  wallTheme = null;
function wallHTML() {
  const felt = store.get("felt", {}),
    myRep = store.get("replies", {}),
    asks = store.get("asks", {}),
    groups = store.get("groups", {});
  const mine = entries()
    .filter(e => e.share === "wall" && (!e.tomorrow || Date.now() >= e.shareAt))
    .map(e => ({ id: e.id, text: e.text, want: e.want || 0, felt: 0, mine: true, replies: [] }));
  const all = [...mine.reverse(), ...SAMPLE_POSTS.map((p, i) => ({ ...p, id: "s" + i }))];
  const themesSeen = [...new Set(SAMPLE_POSTS.map(p => p.theme.en))];
  const posts = wallTheme === null ? all : all.filter(p => p.theme && p.theme.en === wallTheme);
  return `<h1>${t("wall")}</h1><p class="muted">${t("wallIntro")}</p>
  <div class="row" style="margin-bottom:14px"><button class="chip" data-wtheme="" aria-pressed="${wallTheme === null}">${t("allThemes")}</button>${themesSeen
    .map(en => {
      const p = SAMPLE_POSTS.find(x => x.theme.en === en);
      return `<button class="chip" data-wtheme="${esc(en)}" aria-pressed="${wallTheme === en}">${esc(p.theme[lang])}</button>`;
    })
    .join("")}</div>
  ${posts
    .map(p => {
      const reps = [...(p.replies || []), ...(myRep[p.id] || []).map(r => ({ ...r, me: true }))];
      const n = p.felt + (felt[p.id] ? 1 : 0);
      return `<div class="card post"><small class="muted">${p.mine ? t("you") + " · " : ""}${t("want" + p.want)}${p.theme ? " · " + esc(p.theme[lang]) : ""}</small><p>${esc(p.text)}</p>
  <div class="row"><button class="chip" data-felt="${p.id}" aria-pressed="${!!felt[p.id]}">${t("felt")} · ${n}</button>
  ${!p.mine && p.want ? `<button class="chip" data-reply="${p.id}" aria-pressed="${replyOpen === p.id}">${t("reply")}${reps.length ? " · " + reps.length : ""}</button>` : ""}
  ${!p.mine ? `<button class="chip" data-ask="${p.id}" ${asks[p.id] ? "disabled" : ""}>${asks[p.id] ? t("askSent") : t("askTalk")}</button>` : ""}</div>
  ${felt[p.id] && p.theme && !p.mine ? `<div class="card" style="margin:12px 0 0;background:var(--teal-bg);border:0"><p style="margin:0 0 8px">${t("sameBoat").replace("{n}", n)}</p>${groups[p.id] ? `<p class="muted" style="margin:0">${esc(t("joined").replace("{t}", p.theme[lang]))}</p>` : `<button class="primary" data-group="${p.id}">${esc(t("joinGroup").replace("{t}", p.theme[lang]))}</button>`}</div>` : ""}
  ${!p.mine && p.want === 0 ? `<p class="note" style="margin-top:10px">${t("noReplies")}</p>` : ""}
  ${reps.length && p.want ? `<div style="margin-top:12px;border-left:3px solid var(--line);padding-left:12px">${reps.map(r => `<p style="margin:0 0 10px"><small class="muted">${r.me ? t("you") : ""}${r.been ? `${r.me ? " · " : ""}<span class="mood" style="margin:0">${t("beenTag")}</span>` : ""}</small><br>${esc(r.text)}</p>`).join("")}</div>` : ""}
  ${
    replyOpen === p.id
      ? `<div style="margin-top:12px"><textarea id="repTxt" style="min-height:90px" placeholder="${t("replyPh")}"></textarea>
   <label class="eyes" style="margin-top:8px"><input type="checkbox" id="repBeen"> ${t("beenThere")}</label><p class="note">${t("replyRule")}</p>
   <button class="primary" data-sendreply="${p.id}">${t("send")}</button></div>`
      : ""
  }
  </div>`;
    })
    .join("")}
  <p class="note">${t("sample")} ${t("protoWall")}</p>`;
}
