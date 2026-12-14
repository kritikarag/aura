/* Aura · journal.js
   Journal: the list of entries, writing a new entry, the voice composer, viewing and editing an entry, and sharing options. */

function journalHTML() {
  const e = entries().slice().reverse();
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px"><h1 style="margin:0">${t("entries")}</h1><button class="primary" data-act="new">${t("newEntry")}</button></div>
  ${e.length ? `<p style="margin:-4px 0 14px"><button class="ghost" data-act="export" style="padding-left:0">${t("exOpen")}</button></p>` : ""}
  ${e.length ? e.map(x => `<button class="card entry" data-open="${x.id}"><small>${fmt(x.ts)}${x.mood != null ? `<span class="mood">${t("moods")[x.mood]}</span>` : ""}${x.voice ? ` · ${t("voiceTag")}` : ""}${x.share && x.share !== "private" ? ` · ${shareLabel(x)}` : ""}</small>${x.prompt ? `<strong>${esc(x.prompt)}</strong><br>` : ""}${esc(x.text.slice(0, 140))}${x.text.length > 140 ? "…" : ""}</button>`).join("") : `<div class="card"><p class="muted">${t("noEntries")}</p></div>`}`;
}
function shareLabel(x) {
  return x.share === "wall"
    ? x.postStatus === "private"
      ? t("cmOnlyYou")
      : x.postStatus === "hidden"
        ? t("cmReview")
        : t("shared")
    : x.share === "circle"
      ? t("circle")
      : "";
}
function newEntryHTML() {
  return `<button class="ghost" data-act="back">← ${t("back")}</button><h1 style="margin-top:12px">${t("newEntry")}</h1>
  <p class="muted">${t("pickPrompt")}</p>
  <div class="plist">${[t("freeWrite"), ...PROMPTS[lang]].map((p, i) => `<button class="chip" data-prompt-pick="${i}" aria-pressed="${(view.prompt || "") === (i ? p : "")}">${esc(p)}</button>`).join("")}</div>
  ${view.prompt ? `<h2 style="margin-top:16px">${esc(view.prompt)}</h2>` : ""}
  <div style="margin-top:14px">${composerHTML(view.draft)}</div>
  <label>${t("howFeel")}</label><div class="row">${t("moods")
    .map(
      (m, i) =>
        `<button class="chip" data-emood="${i}" aria-pressed="${view.mood === i}">${m}</button>`,
    )
    .join("")}</div>
  <p style="margin-top:14px"><button data-act="back">${t("cancel")}</button></p>`;
}
const MIC =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
function composerHTML(draft) {
  return `<div class="composer"><textarea id="txt" aria-label="${t("placeholder")}" placeholder="${t("placeholder")}">${esc(draft || "")}</textarea>
  <div class="cbar"><button class="mic" id="micBtn" data-act="mic" aria-pressed="false" aria-label="${t("micLabel")}" title="${t("micLabel")}">${MIC}</button><span class="grow" id="micState">${t("micHint")}</span><button class="primary" data-act="save">${t("save")}</button></div></div>
  <p class="muted" id="partial" style="font-style:italic;margin-top:8px"></p>`;
}
function findNames(text) {
  const out = new Set(),
    re = /([^.!?\n]\s)([A-Z][a-z]{2,})/g; // a capitalised word mid-sentence (not the first word)
  let m;
  const skip =
    /^(The|This|That|They|Then|There|What|When|Why|How|And|But|Not|Just|Today|Tomorrow|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|English|Hindi|God|Mom|Dad|Maa|Papa)$/;
  while ((m = re.exec(text))) if (!skip.test(m[2])) out.add(m[2]);
  return [...out];
}
function entryHTML(id) {
  const x = entries().find(e => e.id === id);
  if (!x) {
    view = null;
    return journalHTML();
  }
  const names = findNames(x.text);
  const sh = x.share || "private";
  const r = x.reflection;
  return `<button class="ghost" data-act="back">← ${t("back")}</button>
  <div class="card" style="margin-top:12px"><small class="muted">${fmt(x.ts)}${x.edited ? ` · ${esc(t("editedL").replace("{d}", fmt(x.edited)))}` : ""}${x.mood != null ? `<span class="mood">${t("moods")[x.mood]}</span>` : ""}</small>
  ${x.prompt ? `<h2 style="margin-top:8px">${esc(x.prompt)}</h2>` : ""}
  ${
    view.editing
      ? `<textarea id="editTxt" style="margin-top:8px;min-height:180px">${esc(x.text)}</textarea>${x.reflection ? `<p class="note">${t("editReflNote")}</p>` : ""}
   <div class="row" style="margin-top:10px"><button class="primary" data-act="editSave">${t("editSave")}</button><button data-act="editCancel">${t("cancel")}</button></div>`
      : `<p class="post" style="white-space:pre-wrap">${esc(x.text)}</p><button class="ghost" data-act="edit">${t("editBtn")}</button>`
  }</div>
  ${(() => {
    const sg = x.suggest && CARDS.find(c => c.id === x.suggest);
    return sg
      ? `<div class="card" style="border-color:var(--teal)"><p class="note" style="margin:0 0 4px">${t("suggestH")}</p><strong>${esc(sg[lang].t)}</strong>
   <div class="row" style="margin-top:8px"><button class="primary" data-suggopen="${sg.id}">${t("read")}</button><button class="ghost" data-act="suggOff">${t("suggestOff")}</button></div></div>`
      : "";
  })()}
  ${
    REFLECT_URL
      ? `<div class="card reflect" id="refl">
   ${r ? reflHTML(r) : `<button class="primary" data-act="reflect">${t("reflectBtn")}</button>`}
   <p class="note" style="margin-top:10px">${t("reflectNote")}</p>
  </div>`
      : ""
  }
  <div class="card"><h3>${t("share")}</h3>
   <div class="row">${[
     ["private", t("private")],
     ["wall", t("wallOpt")],
     ["circle", t("circle")],
     ["trusted", t("trusted")],
   ]
     .filter(([k]) => (k === "wall" ? cm.ready() : k === "circle" ? CIRCLES : true))
     .map(
       ([k, l]) =>
         `<button class="chip" data-share="${k}" aria-pressed="${(view.shareSel || sh) === k}">${l}</button>`,
     )
     .join("")}</div>
   ${shareOptsHTML(x, names)}
  </div>
  <button class="ghost" data-act="delete" style="color:var(--coral)">${t("del")}</button>`;
}
function shareOptsHTML(x, names) {
  const sel = view.shareSel || x.share || "private";
  if (sel === "private")
    return x.share && x.share !== "private"
      ? `<p style="margin-top:12px"><button data-act="unshare">${t("unshare")}</button></p>`
      : "";
  const nameWarn =
    names.length && sel !== "trusted"
      ? `<div class="card warn" style="margin-top:12px">${esc(t("names").replace("{n}", names.join(", ")))}</div>`
      : "";
  if (sel === "trusted")
    return `<p class="muted" style="margin-top:12px">${t("trustP")}</p><div class="row">${navigator.share ? `<button class="primary" data-act="sendEntry">${t("sendTo")}</button>` : ""}<button data-act="copy">${t("copyText")}</button></div>`;
  const want = view.want ?? x.want ?? 0;
  const isShared = x.share === sel;
  return `${nameWarn}<label>${t("want")}</label><div class="row">${[0, 1, 2].map(i => `<button class="chip" data-want="${i}" aria-pressed="${want === i}">${t("want" + i)}</button>`).join("")}</div>
   ${sel === "wall" ? `<p class="note">${t("cmEntryNote")}</p>` : `<p class="muted">${t("circleNote")}</p>`}
   <div class="row" style="margin-top:10px"><button class="primary" data-act="share">${t("shareBtn")}</button>${isShared ? `<button data-act="unshare">${t("unshare")}</button>` : ""}</div>
   ${isShared ? `<p class="muted">${shareLabel(x)}</p>` : ""}`;
}
