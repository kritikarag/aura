// Finding real review papers (OpenAlex first, Europe PMC as backup) and fetching one paper's abstract.
// No AI here: everything comes straight from the catalogues.

import { norm, stripHtml } from "../text.js";

const STOP = new Set(
  "a an and the of to in on for with my me i im feeling feel about at from by or is are be been being".split(
    " ",
  ),
);

// "moving to a new city" -> (moving AND new AND city); tags are joined with OR.
function paperQuery(tags) {
  const parts = tags
    .map(tg =>
      norm(tg)
        .split(" ")
        .filter(w => w.length > 2 && !STOP.has(w))
        .slice(0, 4),
    )
    .filter(ws => ws.length)
    .map(ws => `(${ws.join(" AND ")})`);
  return parts.length ? `TITLE:(${parts.join(" OR ")})` : "";
}

const kindOf = types => {
  const t = (types || []).map(x => String(x).toLowerCase());
  return t.some(x => x.includes("meta-analysis"))
    ? "Meta-analysis"
    : t.some(x => x.includes("systematic"))
      ? "Systematic review"
      : t.some(x => x.includes("review"))
        ? "Review"
        : "Study";
};

const cleanAbstract = a =>
  stripHtml(
    String(a || "")
      .replace(/<h4>/gi, " ")
      .replace(/<\/h4>/gi, ": "),
  )
    .replace(/\s+:/g, ":")
    .slice(0, 3500);

function epmcPaper(x) {
  const abstract = cleanAbstract(x.abstractText);
  if (!abstract || !x.title) return null;
  const urls = ((x.fullTextUrlList || {}).fullTextUrl || [])
    .map(u => u.url)
    .filter(u => /^https:/.test(u));
  return {
    id: `epmc:${x.source}:${x.id}`,
    title: stripHtml(x.title).replace(/\.$/, ""),
    authors:
      String(x.authorString || "").split(",")[0] +
      (String(x.authorString || "").includes(",") ? " et al." : ""),
    journal:
      (x.journalInfo && x.journalInfo.journal && x.journalInfo.journal.title) ||
      x.journalTitle ||
      "",
    year: x.pubYear || "",
    kind: kindOf((x.pubTypeList || {}).pubType),
    openAccess: x.isOpenAccess === "Y",
    cited: x.citedByCount || 0,
    link: x.doi
      ? `https://doi.org/${x.doi}`
      : urls[0] || `https://europepmc.org/article/${x.source}/${x.id}`,
    abstract,
  };
}

export async function searchEuropePMC(tags) {
  const q = paperQuery(tags);
  if (!q) return [];
  const query = `${q} AND (PUB_TYPE:"review" OR PUB_TYPE:"systematic-review" OR PUB_TYPE:"meta-analysis") AND HAS_ABSTRACT:y AND PUB_YEAR:[2012 TO 2030] AND LANG:eng`;
  const r = await fetch(
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=12&query=" +
      encodeURIComponent(query),
    { signal: AbortSignal.timeout(25000) }, // Europe PMC often takes 15-25 s
  );
  if (!r.ok) throw new Error("epmc " + r.status);
  return ((await r.json()).resultList || { result: [] }).result.map(epmcPaper).filter(Boolean);
}

function openAlexPaper(w) {
  const inv = w.abstract_inverted_index;
  if (!inv || !w.title) return null;
  const words = [];
  for (const [word, spots] of Object.entries(inv)) for (const i of spots) words[i] = word;
  const abstract = cleanAbstract(words.join(" "));
  if (!abstract) return null;
  const doi = String(w.doi || "").replace(/^https?:\/\/doi\.org\//, "");
  const first = ((w.authorships || [])[0] || {}).author || {};
  return {
    id: `oa:${String(w.id).split("/").pop()}`,
    title: stripHtml(w.title),
    authors: (first.display_name || "") + ((w.authorships || []).length > 1 ? " et al." : ""),
    journal: ((w.primary_location || {}).source || {}).display_name || "",
    year: String(w.publication_year || ""),
    kind: kindOf([
      /meta-analy/i.test(w.title)
        ? "meta-analysis"
        : /systematic/i.test(w.title)
          ? "systematic review"
          : "review",
    ]),
    openAccess: !!(w.open_access && w.open_access.is_oa),
    cited: w.cited_by_count || 0,
    link: doi ? `https://doi.org/${doi}` : String(w.id),
    abstract,
  };
}

// OpenAlex needs a free API key (since Feb 2026). Without one, Cloudflare's shared addresses run out
// of the tiny keyless allowance, so set OPENALEX_KEY as a Secret.
const openAlexAuth = env =>
  "&mailto=aura-app@users.noreply.github.com" +
  (env && env.OPENALEX_KEY ? "&api_key=" + encodeURIComponent(env.OPENALEX_KEY) : "");

// OpenAlex: one title search per tag (fast), merged and ranked by how often they're cited.
export async function searchOpenAlex(tags, env) {
  const select =
    "id,title,publication_year,cited_by_count,open_access,primary_location,doi,authorships,abstract_inverted_index";
  const lists = await Promise.all(
    tags.slice(0, 4).map(async tg => {
      const words = norm(tg)
        .split(" ")
        .filter(w => w.length > 2 && !STOP.has(w))
        .slice(0, 4)
        .join(" ");
      if (!words) return [];
      const r = await fetch(
        "https://api.openalex.org/works?per-page=15&filter=type:review,has_abstract:true,from_publication_date:2012-01-01,title.search:" +
          encodeURIComponent(words) +
          "&select=" +
          select +
          openAlexAuth(env),
        { signal: AbortSignal.timeout(10000) },
      );
      if (!r.ok) throw new Error("openalex " + r.status);
      return (await r.json()).results || [];
    }),
  );
  return takeTurns(
    lists.map(l => l.sort((a, b) => (b.cited_by_count || 0) - (a.cited_by_count || 0))),
  )
    .map(openAlexPaper)
    .filter(Boolean);
}

// Each tag's list is ranked by citations; the lists then take turns, so a heavily cited topic
// (burnout) can't crowd out a quieter one (loneliness). Duplicates are dropped.
function takeTurns(lists) {
  const out = [];
  const seen = new Set();
  for (let i = 0; lists.some(l => i < l.length); i++)
    for (const l of lists)
      if (i < l.length && !seen.has(l[i].id)) {
        seen.add(l[i].id);
        out.push(l[i]);
      }
  return out;
}

// Reviews written for one profession (physician burnout, nurses' stress) read oddly to a general
// reader, so they're skipped unless the person's own tags mention that work.
const PROFESSION =
  /\b(physicians?|doctors?|nurs(e|es|ing)|surgeons?|residents|medical students?|clinicians?|health ?care (workers?|professionals?|staff)|dentists?|pharmacists?|midwi(fe|ves)|teachers?|police|military|veterans?|athletes?)\b/i;

export const forGeneralReader = (papers, tags) =>
  PROFESSION.test(tags.join(" ")) ? papers : papers.filter(p => !PROFESSION.test(p.title));

// Fetch a paper's abstract by its id, so a summary is always grounded in the real paper.
export async function paperById(id, env) {
  const m = String(id || "").match(/^epmc:([A-Z]{2,4}):([A-Za-z0-9]+)$|^oa:(W\d+)$/);
  if (!m) return null;
  if (m[3]) {
    const r = await fetch(`https://api.openalex.org/works/${m[3]}?` + openAlexAuth(env).slice(1), {
      signal: AbortSignal.timeout(10000),
    });
    return r.ok ? openAlexPaper(await r.json()) : null;
  }
  const r = await fetch(
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=1&query=" +
      encodeURIComponent(`EXT_ID:${m[2]} AND SRC:${m[1]}`),
    { signal: AbortSignal.timeout(10000) },
  );
  if (!r.ok) return null;
  const x = ((await r.json()).resultList || { result: [] }).result[0];
  return x ? epmcPaper(x) : null;
}
