/* Aura · checkin.js
   Mood check-in: PHQ-9 and GAD-7 in official English and Hindi wording, fixed scoring and bands, results, summary, and the optional AI explanation. */

/* Mood check-in: PHQ-9 (depression symptoms) and GAD-7 (anxiety symptoms).
   Official English wording. Scored by fixed rules, never by AI. Developed by Drs. Robert L. Spitzer,
   Janet B.W. Williams, Kurt Kroenke and colleagues, with an educational grant from Pfizer Inc.
   No permission required to reproduce, translate, display or distribute.
   Hindi wording: the official Hindi (India) versions from phqscreeners.com. */
const SCREENS = {
  phq9: {
    name: "PHQ-9",
    max: 27,
    bands: [
      [4, "minimal"],
      [9, "mild"],
      [14, "moderate"],
      [19, "modSevere"],
      [27, "severe"],
    ],
    items: [
      "Little interest or pleasure in doing things",
      "Feeling down, depressed, or hopeless",
      "Trouble falling or staying asleep, or sleeping too much",
      "Feeling tired or having little energy",
      "Poor appetite or overeating",
      "Feeling bad about yourself — or that you are a failure or have let yourself or your family down",
      "Trouble concentrating on things, such as reading the newspaper or watching television",
      "Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual",
      "Thoughts that you would be better off dead or of hurting yourself in some way",
    ],
  },
  gad7: {
    name: "GAD-7",
    max: 21,
    bands: [
      [4, "minimal"],
      [9, "mild"],
      [14, "moderate"],
      [21, "severe"],
    ],
    items: [
      "Feeling nervous, anxious or on edge",
      "Not being able to stop or control worrying",
      "Worrying too much about different things",
      "Trouble relaxing",
      "Being so restless that it is hard to sit still",
      "Becoming easily annoyed or irritable",
      "Feeling afraid as if something awful might happen",
    ],
  },
};
// Official Hindi (India) wording from phqscreeners.com, copied word for word. The Hindi GAD-7 form has no
// "how difficult" question, so it reuses the identical one from the Hindi PHQ-9.
const SCREEN_HI = {
  phq9: {
    intro: "पिछले 2 सप्ताहों में, आप इन समस्याओं में से किसी से भी कितनी बार परेशान रहे/रही हैं?",
    opts: ["बिल्कुल नहीं", "कई दिन", "आधे से अधिक दिन", "लगभग हर दिन"],
    items: [
      "कुछ करने में बहुत कम दिलचस्पी या मज़ा आना",
      "उदास, अवसादग्रस्त या निराश महसूस करना",
      "नींद आने या सोये रहने में परेशानी, या फिर बहुत अधिक सोना",
      "थकान महसूस करना या बहुत कम ऊर्जा होना",
      "भूख कम लगना या ज़्यादा खाना",
      "अपने बारे में बुरा महसूस करना - या ऐसा महसूस करना कि आप नाकाम इंसान हैं और आपने खुद को और अपने परिवार को नीचा दिखाया है",
      "अखबार पढ़ने या टेलीविज़न देखने जैसी चीज़ों पर ध्यान देने में परेशानी",
      "इतना धीमे चलना-फिरना या बोलना कि लोगों का ध्यान जाये? या इसका उल्टा - इतना अस्थिर या बेचैन होना कि आप सामान्य से काफ़ी ज़्यादा हिलते-डुलते और चलते-फिरते रहे हैं",
      "ऐसे विचार कि आप मर जाते तो अच्छा होता या किसी ढंग से ख़ुद को नुक्सान पहुंचाना",
    ],
  },
  gad7: {
    intro: "पिछले 2 सप्ताहों के दौरान, आप निम्नलिखित समस्याओं से कितनी बार परेशान हुए ?",
    opts: ["बिल्कुल नहीं", "कई दिनों तक", "आधे से ज्यादा दिनों तक", "लगभग रोज़ाना"],
    items: [
      "बेचैनी, चिंता या तनाव महसूस करना",
      "चिंता रोकने या नियंत्रित कर सकने में असफल रहना",
      "विभिन्न चीज़ों के लिए बहुत ज्यादा चिंता करना",
      "आराम करने मे परेशानी",
      "इतनी ज्यादा बेचैनी, कि स्थिर बैठना मुश्किल हो जाता है",
      "आसानी से चिढ़ना या खिजना",
      "डर महसूस होना कि शायद कुछ बहुत बुरा हो सकता है",
    ],
  },
  diffQ:
    "अगर आपने किन्हीं समस्याओं पर निशान लगाया है, तो बतायें कि इन समस्याओं ने आपके लिए काम करना, घर पर चीज़ों की देखभाल करना, या दूसरे लोगों के साथ मेल-जोल रखना कितना मुश्किल किया है?",
  diff: ["बिल्कुल मुश्किल नहीं", "थोड़ा-बहुत मुश्किल", "बहुत मुश्किल", "बेहद मुश्किल"],
};
const SC_INTRO =
  "Over the last 2 weeks, how often have you been bothered by any of the following problems?";
const SC_OPTS = ["Not at all", "Several days", "More than half the days", "Nearly every day"];
const SC_DIFFQ =
  "If you checked off any problems, how difficult have these problems made it for you to do your work, take care of things at home, or get along with other people?";
const SC_DIFF = [
  "Not difficult at all",
  "Somewhat difficult",
  "Very difficult",
  "Extremely difficult",
];
// The wording to show for a questionnaire in the current language.
const sc = k =>
  lang === "hi"
    ? {
        intro: SCREEN_HI[k].intro,
        opts: SCREEN_HI[k].opts,
        items: SCREEN_HI[k].items,
        diffQ: SCREEN_HI.diffQ,
        diff: SCREEN_HI.diff,
      }
    : { intro: SC_INTRO, opts: SC_OPTS, items: SCREENS[k].items, diffQ: SC_DIFFQ, diff: SC_DIFF };
// scBand: which band a score falls in, using the fixed cut-offs above (never AI).
// e.g. scBand("phq9", 11) -> "moderate".
const scBand = (k, score) => SCREENS[k].bands.find(b => score <= b[0])[1];
// scScore: the total score, adding up each answer (0 = not at all ... 3 = nearly every day).
const scScore = a => a.reduce((x, y) => x + (y || 0), 0);
function screenHTML() {
  const v = view;
  const sec = k => {
    const w = sc(k);
    return `<h2 style="margin-top:22px">${t(k === "phq9" ? "scrPhq" : "scrGad")}</h2><p class="muted">${esc(w.intro)}</p>
   ${w.items
     .map(
       (
         q,
         i,
       ) => `<div class="card scq" style="margin-top:10px"><p style="margin:0 0 8px"><strong>${i + 1}.</strong> ${esc(q)}</p>
    <div class="row">${w.opts.map((o, n) => `<button class="chip" data-sc="${k}:${i}:${n}" aria-pressed="${v.ans[k][i] === n}">${o}</button>`).join("")}</div>
    ${k === "phq9" && i === 8 ? `<div id="sc9" class="card warn" style="margin-top:10px" ${v.ans.phq9[8] > 0 ? "" : "hidden"}><p style="margin:0 0 8px">${t("scr9")}</p><div class="row"><a class="btn primary" href="tel:14416">${t("scrCallTele")}</a><a class="btn" href="tel:112">112</a></div></div>` : ""}</div>`,
     )
     .join("")}
   <div class="card" style="margin-top:10px"><p style="margin:0 0 8px">${esc(w.diffQ)}</p><div class="row">${w.diff.map((o, n) => `<button class="chip" data-scd="${k}:${n}" aria-pressed="${v.diff[k] === n}">${o}</button>`).join("")}</div></div>`;
  };
  return `<button class="ghost" data-act="back">← ${t("back")}</button><h1>${t("scrH")}</h1><p class="muted">${t("scrP")}</p>
  ${sec("phq9")}${sec("gad7")}
  <p style="margin-top:18px"><button class="primary" data-act="scrDone">${t("scrSee")}</button></p><p class="note">${t("scrCredit")}</p>`;
}
function screenSummary(r) {
  const part = (k, x) => {
    const w = sc(k);
    return (
      `${SCREENS[k].name}: ${x.score}/${SCREENS[k].max} (${t("band_" + scBand(k, x.score))})\n` +
      w.items.map((q, i) => `  ${i + 1}. ${q}: ${w.opts[x.ans[i]]}`).join("\n") +
      (x.diff != null ? `\n  ${w.diff[x.diff]}` : "")
    );
  };
  return `${t("scrSumTitle")} · ${fmt(r.ts)}\n\n${part("phq9", r.phq9)}\n\n${part("gad7", r.gad7)}\n\n${t("scrNotDx")}`;
}
function screenResHTML() {
  const all = store.get("screens", []),
    r = all.find(x => x.ts === view.ts);
  if (!r) {
    view = null;
    return supportHTML();
  }
  const card = k => {
    const x = r[k],
      b = scBand(k, x.score),
      ex = x.ex;
    return `<div class="card" style="margin-top:12px"><small class="muted">${t(k === "phq9" ? "scrPhq" : "scrGad")}</small>
     <div class="big" style="margin:4px 0;color:var(--ink)">${x.score}<span class="muted" style="font-size:.5em"> / ${SCREENS[k].max}</span> · ${t("band_" + b)}</div>
     <p>${esc(t(k === "phq9" ? "scrMeanPhq" : "scrMeanGad").replace("{b}", t("bandL_" + b)))}</p><p class="muted">${t("scrNext_" + b)}</p>
     ${ex ? `<div class="card reflect" style="margin-top:8px"><p>${esc(ex.meaning || ex.raw || "")}</p>${ex.stoodOut ? `<p>${esc(ex.stoodOut)}</p>` : ""}${ex.next ? `<p class="muted">${esc(ex.next)}</p>` : ""}<p class="note">${t("reflectNote")}</p></div>` : ""}</div>`;
  };
  const hist = all
    .filter(x => x.ts !== r.ts)
    .slice(-5)
    .reverse();
  return `<button class="ghost" data-act="back">← ${t("back")}</button><h1>${t("scrResH")}</h1>
  ${r.phq9.ans[8] > 0 ? `<div class="card warn"><p style="margin:0 0 8px">${t("scr9")}</p><div class="row"><a class="btn primary" href="tel:14416">${t("scrCallTele")}</a><a class="btn" href="tel:112">112</a></div></div>` : ""}
  ${card("phq9")}${card("gad7")}
  <p class="note" style="margin-top:12px">${t("scrNotDx")}</p>
  ${REFLECT_URL && !(r.phq9.ex && r.gad7.ex) ? `<div class="card" id="scrEx" style="margin-top:12px"><p class="muted" style="margin:0 0 8px">${t("scrExNote")}</p><button data-act="scrExplain">${t("scrExplain")}</button></div>` : ""}
  <div class="card" style="margin-top:12px"><h3>${t("scrSumH")}</h3><p class="muted">${t("scrSumP")}</p>
   <div class="row">${navigator.share ? `<button class="primary" data-act="scrSend">${t("sendTo")}</button>` : ""}<button data-act="scrCopy">${t("copyText")}</button></div></div>
  ${hist.length ? `<h3 style="margin-top:18px">${t("scrHist")}</h3>${hist.map(x => `<p class="muted" style="margin:4px 0">${fmt(x.ts)} · PHQ-9 ${x.phq9.score} · GAD-7 ${x.gad7.score}</p>`).join("")}` : ""}
  <p class="note" style="margin-top:12px">${t("scrAgain")}</p><button class="ghost" data-act="scrDelete" style="color:var(--coral)">${t("scrDel")}</button>`;
}
async function screenExplain() {
  const all = store.get("screens", []),
    r = all.find(x => x.ts === view.ts),
    box = $("scrEx");
  if (!r || !box) return;
  box.innerHTML = `<p class="muted">${t("reflecting")}</p>`;
  const replyLang = lang === "hi" ? "Hindi (Devanagari script)" : "English";
  try {
    for (const k of ["phq9", "gad7"]) {
      if (r[k].ex) continue;
      const x = r[k];
      const resp = await fetch(REFLECT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "screen",
          type: k,
          score: x.score,
          band: scBand(k, x.score),
          selfHarm: k === "phq9" && x.ans[8] > 0,
          items: SCREENS[k].items.map((q, i) => ({ q, a: SC_OPTS[x.ans[i]], v: x.ans[i] })),
          difficulty: x.diff != null ? SC_DIFF[x.diff] : "",
          lang: replyLang,
        }),
      });
      if (resp.status === 429) {
        box.innerHTML = `<p class="muted">${await limitMsg(resp)}</p>`;
        return;
      }
      if (!resp.ok) throw 0;
      const res = await resp.json();
      let ex;
      try {
        ex = JSON.parse(res.text.match(/\{[\s\S]*\}/)[0]);
        if (!ex.meaning) throw 0;
      } catch (e) {
        ex = { raw: res.text };
      }
      x.ex = ex;
      store.set("screens", all);
    }
    render();
  } catch (e) {
    box.innerHTML = `<p class="muted">${t("reflectErr")}</p><button data-act="scrExplain">${t("scrExplain")}</button>`;
  }
}
