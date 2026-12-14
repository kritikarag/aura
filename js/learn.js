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
  ${recHTML()}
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
  <h2 style="margin-top:22px">${t("booksPicked")}</h2><p class="note">${t("bookNote")}</p>
  ${BOOKS.map(b => `<div class="card"><strong>${esc(b.t)}</strong><br><span class="note">${esc(b.a)}</span><p style="margin:6px 0 0">${esc(b[lang])}</p></div>`).join("")}`;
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
    arts = rec.articles || [];
  if (!books.length && !arts.length)
    return `<div class="card"><p class="muted" style="margin:0">${t("recNone")}</p></div>`;
  const dropped =
    (rec.checked ? rec.checked.books + rec.checked.articles : 0) - books.length - arts.length;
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
  }
  <p class="note">${t("recChecked")}${dropped > 0 ? " " + t("recDropped").replace("{n}", dropped) : ""}</p>`;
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
  try {
    const resp = await fetch(REFLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "recommend", tags }),
    });
    if (resp.status === 429) toast(await limitMsg(resp));
    else if (!resp.ok) toast(t("recErr"));
    else {
      const d = await resp.json();
      if (d.crisis) gentleSheet();
      else {
        rec = { tags, books: d.books || [], articles: d.articles || [], checked: d.checked };
        store.set("learnRec", rec);
      }
    }
  } catch (e) {
    toast(t("recErr"));
  }
  recBusy = false;
  if (tab === "learn") render();
}
