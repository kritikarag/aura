/* Aura · story.js
   My Story: the three layers (short, fuller, private), tags, the listener preview, and sending it to someone you trust. */

function storyHTML() {
  const s = store.get("story", { short: "", fuller: "", priv: "", tags: [] });
  const layer = (view && view.layer) || store.get("layer", "s");
  const tagList = TAGS[lang];
  return `<h1>${t("story")}</h1><p class="muted">${t("storyIntro")}</p>
  <div class="card"><label for="sShort" style="margin-top:0">${t("short")}</label><p class="note">${t("shortH")}</p><textarea id="sShort" style="min-height:100px">${esc(s.short)}</textarea>
  <label for="sFull">${t("fuller")}</label><p class="note">${t("fullerH")}</p><textarea id="sFull">${esc(s.fuller)}</textarea>
  <label for="sPriv">${t("privateL")}</label><p class="note">${t("privateH")}</p><textarea id="sPriv">${esc(s.priv)}</textarea>
  <label>${t("tags")}</label><div class="row">${tagList.map((g, i) => `<button class="chip" data-tag="${i}" aria-pressed="${s.tags.includes(i)}">${esc(g)}</button>`).join("")}</div>
  <p style="margin-top:14px"><button class="primary" data-act="saveStory">${t("saveStory")}</button></p></div>
  <div class="card"><h3>${t("preview")}</h3><div class="row">${[
    ["s", t("layerS")],
    ["f", t("layerF")],
  ]
    .map(
      ([k, l]) =>
        `<button class="chip" data-layer="${k}" aria-pressed="${layer === k}">${l}</button>`,
    )
    .join("")}</div>
  <div class="card" style="margin:12px 0 0;background:var(--bg)"><div class="row">${s.tags.map(i => `<span class="mood" style="margin:0">${esc(tagList[i])}</span>`).join("")}</div>
  <p class="layer">${esc(s.short) || "<span class='muted'>—</span>"}</p>${layer === "f" && s.fuller ? `<hr style="border:0;border-top:1px solid var(--line)"><p class="layer">${esc(s.fuller)}</p>` : ""}</div>
  ${s.short ? `<p class="note" style="margin-top:12px">${t("sendStoryP")}</p><div class="row">${navigator.share ? `<button class="primary" data-act="sendStory">${t("sendStory")}</button>` : ""}<button data-act="copyStory">${t("copyStory")}</button></div>` : ""}</div>
  ${entries().length ? `<div class="card"><h3 style="margin-top:0">${t("storyExH")}</h3><p class="muted" style="margin-top:0">${t("storyExP")}</p><button data-act="export" data-story="1">${t("exOpen")}</button></div>` : ""}`;
}

function storyText() {
  const s = store.get("story", { short: "", fuller: "", priv: "", tags: [] }),
    layer = (view && view.layer) || store.get("layer", "s");
  const tags = s.tags.map(i => TAGS[lang][i]).join(", ");
  return [tags, s.short, layer === "f" ? s.fuller : ""].filter(Boolean).join("\n\n");
}
function sendText(text) {
  navigator.share({ text }).catch(() => {});
}
function saveStoryFields() {
  const s = store.get("story", { short: "", fuller: "", priv: "", tags: [] });
  if ($("sShort")) {
    s.short = $("sShort").value;
    s.fuller = $("sFull").value;
    s.priv = $("sPriv").value;
  }
  store.set("story", s);
  return s;
}
