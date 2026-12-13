/* Aura · learn.js
   Learn: research cards by topic, books, the article, and the suggestion of a related read after an entry. */

let learnTopic = null,
  openCard = null,
  openArt = false;
function cardHTML(c, full) {
  const x = c[lang],
    saved = store.get("savedCards", {})[c.id];
  return `<div class="card"><div class="row" style="margin-bottom:6px"><span class="mood" style="margin:0">${esc(TOPICS[lang][c.topic])}</span><span class="note">${c.strong ? t("strongEv") : t("earlyEv")}</span></div>
  <h3 style="margin:4px 0 6px">${esc(x.t)}</h3>${
    full
      ? `<p>${esc(x.b)}</p><p class="note"><em>${t("source")}: ${esc(c.src)}</em></p>
  <div class="row"><button class="primary" data-cardwrite="${c.id}">${t("writeAbout")}</button><button class="chip" data-cardsave="${c.id}" aria-pressed="${!!saved}">${saved ? t("savedCard") : t("saveCard")}</button></div>`
      : `<button class="ghost" data-cardopen="${c.id}" style="padding-left:0">${t("read")} →</button>`
  }</div>`;
}
function learnHTML() {
  if (openArt) {
    const A = ARTICLE;
    return `<button class="ghost" data-act="artBack">← ${t("back")}</button>
   <article class="card" style="margin-top:12px"><p class="note">${A.time} ${t("min")}</p><h1>${esc(A.t)}</h1>${lang === "hi" ? `<p class="muted">${t("artNoteHi")}</p>` : ""}
   ${A.body.map(([k, v]) => (k === "p" ? `<p>${esc(v)}</p>` : k === "h" ? `<h3 style="margin-top:18px">${esc(v)}</h3>` : k === "ul" ? `<ul style="padding-left:20px">${v.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` : `<figure style="margin:14px 0">${ARTICLE_FIG}</figure>`)).join("")}
   <button class="primary" data-act="artWrite">${t("writeAbout")}</button>
   <h3 style="margin-top:18px">${t("sourcesH")}</h3><ul class="note" style="padding-left:20px">${A.src.map(x => `<li>${esc(x)}</li>`).join("")}</ul></article>`;
  }
  const day = CARDS[new Date().getDate() % CARDS.length];
  const list = CARDS.filter(c => !learnTopic || c.topic === learnTopic);
  return `<h1>${t("learnH")}</h1><p class="muted">${t("learnP")}</p>
  <p class="note" style="margin:14px 0 6px">${t("todayCard")}</p>${cardHTML(day, true)}
  <h2 style="margin-top:22px">${t("articles")}</h2><button class="card entry" data-act="artOpen"><small>${ARTICLE.time} ${t("min")}</small><strong>${esc(ARTICLE.t)}</strong></button>
  <h2 style="margin-top:22px">${t("learn")}</h2><div class="row" style="margin-bottom:12px"><button class="chip" data-ltopic="" aria-pressed="${!learnTopic}">${t("allTopics")}</button>${Object.keys(
    TOPICS.en,
  )
    .map(
      k =>
        `<button class="chip" data-ltopic="${k}" aria-pressed="${learnTopic === k}">${esc(TOPICS[lang][k])}</button>`,
    )
    .join("")}</div>
  ${list.map(c => cardHTML(c, openCard === c.id)).join("")}
  <h2 style="margin-top:22px">${t("books")}</h2><p class="note">${t("bookNote")}</p>
  ${BOOKS.map(b => `<div class="card"><strong>${esc(b.t)}</strong><br><span class="note">${esc(b.a)}</span><p style="margin:6px 0 0">${esc(b[lang])}</p></div>`).join("")}`;
}
function suggestFor(text, mood) {
  if (!store.get("learnSuggest", true) || CRISIS.test(text) || mood === 0) return null;
  return CARDS.find(c => c.match.test(text)) || null;
}
