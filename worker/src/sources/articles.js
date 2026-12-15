// Checking that an AI-suggested article is on a trusted health site and the page really loads.

const ARTICLE_SITES = [
  "who.int",
  "nhs.uk",
  "nimh.nih.gov",
  "mind.org.uk",
  "apa.org",
  "helpguide.org",
  "mentalhealth.org.uk",
  "nami.org",
  "telemanas.mohfw.gov.in",
];

const onTrustedSite = url => {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      ARTICLE_SITES.some(d => u.hostname === d || u.hostname.endsWith("." + d))
    );
  } catch {
    return false;
  }
};

// Is this suggested article on a trusted site, and does the page actually load?
export async function verifyArticle(a) {
  const url = String(a.url || "");
  if (!onTrustedSite(url)) return null;
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": "AuraLinkCheck/1.0" },
    });
    if (!r.ok || !onTrustedSite(r.url || url)) return null;
    return {
      title: String(a.title || "").slice(0, 160),
      url: r.url || url,
      site: new URL(r.url || url).hostname.replace(/^www\./, ""),
      why: String(a.why || "").slice(0, 220),
    };
  } catch {
    return null;
  }
}
