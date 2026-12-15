// Checking that an AI-suggested book is real, using Open Library and Google Books.

import { norm, stripHtml } from "../text.js";

// Is this suggested book real? Look it up in a book catalogue and only accept a close title + author
// match that has a description. Open Library needs no key; Google Books is used first only when you
// add your own GOOGLE_BOOKS_KEY (without one, Google's shared daily allowance is often used up).
const titleMatches = (found, want) => {
  const f = norm(found),
    w = norm(want).split(" ").slice(0, 6).join(" ");
  return !!f && (f.startsWith(w) || w.startsWith(f));
};

const storeLinks = (title, author) => {
  const q = encodeURIComponent(`${title} ${author}`);
  return {
    amazon: `https://www.amazon.in/s?k=${q}&i=stripbooks`,
    goodreads: `https://www.goodreads.com/search?q=${q}`,
    google: `https://www.google.com/search?tbm=bks&q=${q}`,
  };
};

async function fromOpenLibrary(title, author) {
  const last = norm(author).split(" ").slice(-1)[0];
  const ua = { headers: { "User-Agent": "Aura/1.0 (wellbeing journal; book check)" } };
  const r = await fetch(
    "https://openlibrary.org/search.json?limit=5&fields=key,title,subtitle,author_name,cover_i,first_publish_year&title=" +
      encodeURIComponent(title) +
      "&author=" +
      encodeURIComponent(last),
    ua,
  );
  if (!r.ok) return null;
  const doc = ((await r.json()).docs || []).find(
    d => titleMatches(d.title, title) && (d.author_name || []).some(a => norm(a).includes(last)),
  );
  if (!doc) return null;
  const w = await fetch(`https://openlibrary.org${doc.key}.json`, ua);
  if (!w.ok) return null;
  const work = await w.json();
  const desc = stripHtml(
    typeof work.description === "string" ? work.description : (work.description || {}).value,
  )
    .replace(/\(\[source\][^)]*\)/gi, "")
    .replace(/-{3,}[\s\S]*$/, "") // drop "----------" sections listing other editions
    .trim();
  if (!desc) return null;
  const by = (doc.author_name || [author])[0];
  return {
    title: doc.title + (doc.subtitle ? ": " + doc.subtitle : ""),
    author: (doc.author_name || [author]).slice(0, 2).join(", "),
    summary: desc,
    cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
    year: doc.first_publish_year ? String(doc.first_publish_year) : "",
    links: storeLinks(doc.title, by),
  };
}

async function fromGoogleBooks(env, title, author) {
  const last = norm(author).split(" ").slice(-1)[0];
  const r = await fetch(
    "https://www.googleapis.com/books/v1/volumes?maxResults=5&printType=books&q=" +
      encodeURIComponent(`intitle:${title} inauthor:${last}`) +
      (env.GOOGLE_BOOKS_KEY ? "&key=" + env.GOOGLE_BOOKS_KEY : ""),
  );
  if (!r.ok) return null;
  const hit = ((await r.json()).items || [])
    .map(i => i.volumeInfo || {})
    .find(v => titleMatches(v.title, title) && (v.authors || []).some(a => norm(a).includes(last)));
  if (!hit) return null;
  const desc = stripHtml(hit.description);
  if (!desc) return null;
  const img = hit.imageLinks && (hit.imageLinks.thumbnail || hit.imageLinks.smallThumbnail);
  const by = (hit.authors || [author])[0];
  return {
    title: hit.title + (hit.subtitle ? ": " + hit.subtitle : ""),
    author: (hit.authors || [author]).join(", "),
    summary: desc,
    cover: img ? img.replace(/^http:/, "https:").replace("&edge=curl", "") : null,
    year: (hit.publishedDate || "").slice(0, 4),
    links: {
      ...storeLinks(hit.title, by),
      google: (hit.infoLink || hit.canonicalVolumeLink || storeLinks(hit.title, by).google).replace(
        /^http:/,
        "https:",
      ),
    },
  };
}

export async function verifyBook(env, b) {
  const title = String(b.title || "").slice(0, 120),
    author = String(b.author || "").slice(0, 80);
  if (!title || !author) return null;
  const order = env.GOOGLE_BOOKS_KEY
    ? [() => fromGoogleBooks(env, title, author), () => fromOpenLibrary(title, author)]
    : [() => fromOpenLibrary(title, author), () => fromGoogleBooks(env, title, author)];
  for (const look of order) {
    try {
      const found = await look();
      if (found)
        return {
          ...found,
          summary: found.summary.slice(0, 1200),
          why: String(b.why || "").slice(0, 220),
        };
    } catch {
      // try the next catalogue
    }
  }
  return null; // not found anywhere: leave it out rather than show a book we couldn't check
}
