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
      : `<button data-cardopen="${c.id}">${t("read")} →</button>`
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
  ${recHTML()}
  <section class="fromaura"><h2>${t("fromAuraH")}</h2><p class="muted" style="margin-top:0">${t("fromAuraP")}</p>
  <h3>${t("todayCard")}</h3>${cardHTML(day, true)}
  <h3>${t("longRead")}</h3><button class="card entry" data-act="artOpen"><small>${ARTICLE.time} ${t("min")}</small><strong>${esc(ARTICLE.t)}</strong></button>
  <h3>${t("shortReads")}</h3><div class="row" style="margin-bottom:12px"><button class="chip" data-ltopic="" aria-pressed="${!learnTopic}">${t("allTopics")}</button>${Object.keys(
    TOPICS.en,
  )
    .map(
      k =>
        `<button class="chip" data-ltopic="${k}" aria-pressed="${learnTopic === k}">${esc(TOPICS[lang][k])}</button>`,
    )
    .join("")}</div>
  ${list.map(c => cardHTML(c, openCard === c.id)).join("")}
  <h3>${t("booksPicked")}</h3><p class="note">${t("bookNote")}</p>
  ${BOOKS.map(b => `<div class="card"><strong>${esc(b.t)}</strong><br><span class="note">${esc(b.a)}</span><p style="margin:6px 0 0">${esc(b[lang])}</p></div>`).join("")}</section>`;
}
function suggestFor(text, mood) {
  if (!store.get("learnSuggest", true) || CRISIS.test(text) || mood === 0) return null;
  return CARDS.find(c => c.match.test(text)) || null;
}

/* ---------- Reading picked for you: AI suggestions, checked by the Worker ----------
   The person adds tags (topic chips or their own words). Only the tags go to the Worker,
   which asks the AI for books and articles, keeps only books found on Google Books (with their
   real cover and summary) and articles on trusted health sites that actually load. */
const REC_TOPICS = [
  "recLonely",
  "recAnxiety",
  "recSad",
  "recAnger",
  "recFamily",
  "recLove",
  "recGrief",
  "recSleep",
  "recSelfWorth",
  "recTrauma",
  "recWork",
];
let rec = store.get("learnRec", null); // last result: { tags, books, articles, checked }
let recBusy = false;

const recTags = () => store.get("learnTags", []);
function recAddTag(x) {
  x = String(x || "")
    .trim()
    .slice(0, 40);
  if (!x) return;
  const tags = recTags();
  if (tags.some(t2 => t2.toLowerCase() === x.toLowerCase()) || tags.length >= 8) return;
  store.set("learnTags", [...tags, x]);
}
const safeUrl = u => (/^https:\/\//.test(String(u || "")) ? String(u) : "");
const firstLine = txt => {
  const s = String(txt || "");
  const m = s.slice(20).search(/[.!?](\s|$)/); // skip "Dr." and the like near the start
  const cut = m < 0 ? -1 : m + 20;
  const one = cut > 20 && cut < 140 ? s.slice(0, cut + 1) : s.slice(0, 110);
  return one.length < s.length && !/[.!?]$/.test(one) ? one.trim() + "…" : one;
};

function recHTML() {
  const tags = recTags();
  const canAsk = !!REFLECT_URL;
  return `<div class="card"><h2 style="margin-top:0">${t("recH")}</h2><p class="muted" style="margin-top:0">${t("recP")}</p>
  <div class="row">${REC_TOPICS.map(k => `<button class="chip sm" data-rectopic="${esc(t(k))}" aria-pressed="${tags.includes(t(k))}">${t(k)}</button>`).join("")}</div>
  <label for="recTag">${t("recOwn")}</label>
  <div class="row"><input id="recTag" maxlength="40" placeholder="${t("recOwnPh")}" style="flex:1;min-width:150px"><button data-act="recAdd">${t("recAddBtn")}</button></div>
  ${tags.length ? `<p class="note" style="margin:10px 0 4px">${t("recYour")}</p><div class="row">${tags.map((x, i) => `<button class="chip sm" data-recdel="${i}" aria-label="${esc(t("recRemove"))} ${esc(x)}">${esc(x)} ✕</button>`).join("")}</div>` : ""}
  ${
    canAsk
      ? `<p style="margin-top:12px"><button class="primary" data-act="recGo" ${!tags.length || recBusy ? "disabled" : ""}>${recBusy ? t("recBusy") : t("recGo")}</button></p><p class="note" style="margin:0">${t("recPriv")}</p>`
      : ""
  }</div>
  ${rec && rec.tags && rec.tags.join("|") === tags.join("|") ? recResultsHTML() : ""}`;
}

function recResultsHTML() {
  const books = rec.books || [],
    arts = rec.articles || [],
    papers = rec.papers || [];
  if (!books.length && !arts.length && !papers.length)
    return `<div class="card"><p class="muted" style="margin:0">${t("recNone")}</p></div>`;
  return `${
    books.length
      ? `<h2 style="margin-top:22px">${t("recBooks")}</h2><div class="bookgrid">${books
          .map(
            (b, i) =>
              `<button class="book" data-book="${i}">${b.cover ? `<img src="${esc(safeUrl(b.cover))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="nocover">${esc(b.title)}</span>`}<strong>${esc(b.title.split(":")[0])}</strong><small>${esc(b.author)}</small><span class="blurb">${esc(firstLine(b.summary))}</span></button>`,
          )
          .join("")}</div>`
      : ""
  }
  ${
    arts.length
      ? `<h2 style="margin-top:22px">${t("recArts")}</h2>${arts
          .map(
            a =>
              `<a class="card entry artlink" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer"><small>${esc(a.site)} ↗</small><strong>${esc(a.title)}</strong><span class="muted">${esc(a.why)}</span></a>`,
          )
          .join("")}`
      : ""
  }${papers.length ? `<h2 style="margin-top:22px">${t("resH")}</h2><p class="note" style="margin-top:0">${t("resP")}</p>${papers.map((p, i) => paperHTML(p, i)).join("")}` : ""}`;
}

function bookSheet(i) {
  const b = rec.books[i];
  if (!b) return;
  const link = (u, label) =>
    safeUrl(u)
      ? `<a class="btnlink" href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
      : "";
  openSheet(`<div class="bookhead">${b.cover ? `<img src="${esc(safeUrl(b.cover))}" alt="" referrerpolicy="no-referrer">` : ""}<div><h2 style="margin:0 0 4px">${esc(b.title)}</h2><p class="muted" style="margin:0">${esc(b.author)}${b.year ? " · " + esc(b.year) : ""}</p></div></div>
  ${b.why ? `<h3>${t("recWhy")}</h3><p>${esc(b.why)}</p><p class="note">${t("recWhyNote")}</p>` : ""}
  <h3>${t("recAbout")}</h3><p style="white-space:pre-wrap">${esc(b.summary)}</p><p class="note">${t("recAboutNote")}</p>
  <div class="row" style="margin-top:10px">${link(b.links.amazon, "Amazon.in")}${link(b.links.goodreads, "Goodreads")}${link(b.links.google, "Google Books")}</div>
  <button class="ghost" data-act="closeSheet" style="margin-top:12px">${t("close")}</button>`);
}

async function recFetch() {
  const tags = recTags();
  if (!tags.length || recBusy) return;
  recBusy = true;
  render();
  const ask = mode =>
    fetch(REFLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, tags }),
    });
  // Research papers come from a catalogue search (quick, no AI), so they can show up first.
  const papersP = ask("research")
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  try {
    const resp = await ask("recommend");
    if (resp.status === 429) toast(await limitMsg(resp));
    else if (!resp.ok) toast(t("recErr"));
    else {
      const d = await resp.json();
      if (d.crisis) gentleSheet();
      else {
        const pd = await papersP;
        rec = {
          tags,
          books: d.books || [],
          articles: d.articles || [],
          papers: pd.papers || [],
          checked: d.checked,
        };
        store.set("learnRec", rec);
      }
    }
  } catch (e) {
    toast(t("recErr"));
  }
  if (!rec || rec.tags !== tags) {
    // the suggestions failed, but research papers can still be shown
    const pd = await papersP;
    if (pd.papers && pd.papers.length && !pd.crisis) {
      rec = { tags, books: [], articles: [], papers: pd.papers };
      store.set("learnRec", rec);
    }
  }
  recBusy = false;
  if (tab === "learn") render();
}

// A research paper card: what kind of study, where and when, and a plain-words summary on tap.
function paperHTML(p, i) {
  const sm = p.summary;
  return `<div class="card paper"><div class="row" style="gap:6px;margin-bottom:6px"><span class="pill">${esc(p.kind)}</span>${p.openAccess ? `<span class="pill oa">${t("resOpen")}</span>` : ""}</div>
  <strong>${esc(p.title)}</strong>
  <p class="note" style="margin:4px 0 8px">${esc([p.authors, p.journal, p.year].filter(Boolean).join(" · "))}${p.cited ? ` · ${t("resCited").replace("{n}", p.cited)}` : ""}</p>
  ${
    sm
      ? `<div class="paperSum"><p><strong>${t("resStudied")}</strong> ${esc(sm.studied)}</p><p><strong>${t("resFound")}</strong> ${esc(sm.found)}</p><p><strong>${t("resStrength")}</strong> ${esc(sm.strength)}</p><p class="note">${esc(sm.careful)} ${t("resAiNote")}</p></div>`
      : `<button data-paper="${i}" ${p.busy ? "disabled" : ""}>${p.busy ? t("resSumming") : t("resSum")}</button>`
  }
  ${safeUrl(p.link) ? `<p style="margin:8px 0 0"><a class="btnlink" href="${esc(safeUrl(p.link))}" target="_blank" rel="noopener noreferrer">${t("resRead")} ↗</a></p>` : ""}</div>`;
}

async function paperSummarise(i) {
  const p = rec && rec.papers && rec.papers[i];
  if (!p || p.busy || p.summary) return;
  p.busy = true;
  render();
  try {
    const resp = await fetch(REFLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "paperSummary", id: p.id }),
    });
    if (resp.status === 429) toast(await limitMsg(resp));
    else if (!resp.ok) toast(t("resErr"));
    else {
      const d = await resp.json();
      if (d.summary) p.summary = d.summary;
    }
  } catch (e) {
    toast(t("resErr"));
  }
  delete p.busy;
  store.set("learnRec", rec);
  if (tab === "learn") render();
}
