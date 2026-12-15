/* Aura · export.js
   Export for my therapist: pick a date range and what to include (entries, mood check-ins,
   body check-ins, AI reflections, My Story), add an optional AI summary, then save as PDF
   (through the phone's own print / "Save as PDF") or share as text.
   Everything is put together on the phone. Only the optional summary is sent to the Worker. */

const DAY = 864e5;
const bandL = (k, score) => t("band_" + scBand(k, score)); // e.g. "Moderate"
const isoDay = d => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
// Start and end of the chosen range as timestamps (the end date counts as a whole day).
const rangeOf = v => [
  new Date(v.from + "T00:00:00").getTime(),
  new Date(v.to + "T23:59:59.999").getTime(),
];

function openExport(withStory) {
  const last = store.get("lastExport", null);
  view = {
    type: "export",
    from: isoDay(Date.now() - 13 * DAY),
    to: isoDay(Date.now()),
    quick: "14",
    inc: { entries: true, checkins: true, body: true, refl: false, story: !!withStory },
    summary: null,
    last,
  };
  render();
}

// Everything that falls inside the range, in date order.
function exportData(v) {
  const [a, b] = rangeOf(v);
  const inRange = ts => ts >= a && ts <= b;
  const ents = entries().filter(e => inRange(e.ts));
  const screens = store.get("screens", []).filter(s => inRange(s.ts));
  const log = bodyLog(),
    notes = bodyNotes();
  const body = [...new Set([...Object.keys(log), ...Object.keys(notes)])]
    .map(d => ({ ts: new Date(d).getTime(), syms: log[d] || [], note: notes[d] || "" }))
    .filter(x => (x.syms.length || x.note) && inRange(x.ts))
    .sort((x, y) => x.ts - y.ts);
  const s = store.get("story", { short: "", fuller: "" });
  return { ents, screens, body, story: s.short || s.fuller ? s : null };
}

// One day of body check-ins in words, with any "Something else" note.
const bodyDay = b => [...b.syms.map(bodyName), ...(b.note ? [b.note] : [])].join(", ");

const dayName = ts =>
  new Date(ts).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const timeOf = ts =>
  new Date(ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
const rangeTitle = v => `${dayName(rangeOf(v)[0])} – ${dayName(rangeOf(v)[1])}`;

function exportHTML() {
  const v = view,
    d = exportData(v);
  const box = (k, label, n) =>
    `<label class="tick"><input type="checkbox" data-exinc="${k}" ${v.inc[k] ? "checked" : ""}> ${label}${n != null ? ` <span class="muted">(${n})</span>` : ""}</label>`;
  const quick = [
    ["14", t("exQ14")],
    ["30", t("exQ30")],
    ...(v.last ? [["last", t("exQLast")]] : []),
  ];
  const sm = v.summary;
  return `<button class="ghost" data-act="back">← ${t("back")}</button>
  <h1 style="margin-top:12px">${t("exH")}</h1><p class="muted">${t("exP")}</p>
  <div class="card"><h3 style="margin-top:0">${t("exDates")}</h3>
   <div class="row">${quick.map(([k, l]) => `<button class="chip" data-exq="${k}" aria-pressed="${v.quick === k}">${l}</button>`).join("")}</div>
   <div class="row" style="margin-top:10px;gap:10px"><label style="margin:0;flex:1">${t("exFrom")}<input type="date" id="exFrom" value="${v.from}" max="${v.to}"></label>
   <label style="margin:0;flex:1">${t("exTo")}<input type="date" id="exTo" value="${v.to}" min="${v.from}" max="${isoDay(Date.now())}"></label></div></div>
  <div class="card"><h3 style="margin-top:0">${t("exInc")}</h3>
   ${box("entries", t("exEntries"), d.ents.length)}
   ${box("checkins", t("exCheckins"), d.screens.length)}
   ${box("body", t("exBody"), d.body.length)}
   ${box("refl", t("exRefl"), d.ents.filter(e => e.reflection).length)}
   ${d.story ? box("story", t("exStory")) : ""}
   <p class="note">${t("exPrivNote")}</p></div>
  ${
    REFLECT_URL && d.ents.length
      ? `<div class="card" id="exSum"><h3 style="margin-top:0">${t("exSumH")}</h3>${
          sm
            ? exSummaryHTML(sm)
            : `<p class="muted" style="margin-top:0">${t("exSumP")}</p><button data-act="exSummary">${t("exSumBtn")}</button>`
        }</div>`
      : ""
  }
  ${
    d.ents.length || d.screens.length || d.body.length
      ? `<div class="row" style="margin-top:6px"><button class="primary" data-act="exPdf">${t("exPdf")}</button>${navigator.share ? `<button data-act="exShare">${t("exShare")}</button>` : ""}<button data-act="exCopy">${t("exCopy")}</button></div>
   <p class="note">${t("exPdfNote")}</p>`
      : `<div class="card"><p class="muted" style="margin:0">${t("exNothing")}</p></div>`
  }`;
}

function exSummaryHTML(sm) {
  if (sm.raw)
    return `<p style="white-space:pre-wrap">${esc(sm.raw)}</p><p class="note">${t("exSumNote")}</p>`;
  return `<p>${esc(sm.overview || "")}</p>
  ${sm.themes && sm.themes.length ? `<p style="margin-bottom:4px"><strong>${t("exThemes")}</strong></p><ul style="margin-top:0;padding-left:20px">${sm.themes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
  ${sm.moodTrend ? `<p><strong>${t("exTrend")}</strong> ${esc(sm.moodTrend)}</p>` : ""}
  ${sm.toDiscuss ? `<p><strong>${t("exDiscuss")}</strong> ${esc(sm.toDiscuss)}</p>` : ""}
  <p class="note">${t("exSumNote")}</p>`;
}

// Optional AI summary: sends only the entries in the range (and check-in scores) to your Worker.
async function exportSummary() {
  const v = view,
    d = exportData(v),
    box = $("exSum");
  box.innerHTML = `<h3 style="margin-top:0">${t("exSumH")}</h3><p class="muted">${t("reflecting")}</p>`;
  let budget = 12000;
  const lines = [];
  for (const e of d.ents) {
    if (budget <= 0) break;
    const txt = e.text.slice(0, Math.min(1500, budget));
    budget -= txt.length;
    lines.push(`${dayName(e.ts)}${e.mood != null ? ` (mood: ${T.en.moods[e.mood]})` : ""}: ${txt}`);
  }
  const scores = d.screens.map(
    s =>
      `${dayName(s.ts)}: PHQ-9 ${s.phq9.score} (${scBand("phq9", s.phq9.score)}), GAD-7 ${s.gad7.score} (${scBand("gad7", s.gad7.score)})`,
  );
  try {
    const resp = await fetch(REFLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "summary",
        range: rangeTitle(v),
        entries: lines.join("\n\n"),
        scores: scores.join("\n"),
        lang: "English",
      }),
    });
    if (resp.status === 429) {
      box.innerHTML = `<h3 style="margin-top:0">${t("exSumH")}</h3><p class="muted">${await limitMsg(resp)}</p>`;
      return;
    }
    if (!resp.ok) throw new Error("bad");
    const res = await resp.json();
    let r;
    try {
      r = JSON.parse(res.text.match(/\{[\s\S]*\}/)[0]);
      if (!r.overview) throw 0;
    } catch (e) {
      r = { raw: res.text };
    }
    if (view === v) {
      v.summary = r;
      render();
    }
  } catch (err) {
    box.innerHTML = `<h3 style="margin-top:0">${t("exSumH")}</h3><p class="muted">${t("reflectErr")}</p><button data-act="exSummary">${t("exSumBtn")}</button>`;
  }
}

// The same content as plain text, for sharing or copying.
function exportText(v) {
  const d = exportData(v),
    out = [`${t("exDocH")} · ${rangeTitle(v)}`, t("exDocNote"), ""];
  const sm = v.summary;
  if (sm) {
    out.push(`== ${t("exSumH")} (${t("exAiTag")}) ==`);
    if (sm.raw) out.push(sm.raw);
    else {
      out.push(sm.overview || "");
      if (sm.themes && sm.themes.length) out.push(t("exThemes"), ...sm.themes.map(x => "- " + x));
      if (sm.moodTrend) out.push(`${t("exTrend")} ${sm.moodTrend}`);
      if (sm.toDiscuss) out.push(`${t("exDiscuss")} ${sm.toDiscuss}`);
    }
    out.push("");
  }
  if (v.inc.story && d.story) out.push(`== ${t("story")} ==`, d.story.short, d.story.fuller, "");
  if (v.inc.checkins && d.screens.length) {
    out.push(`== ${t("exCheckins")} ==`);
    d.screens.forEach(s =>
      out.push(
        `${dayName(s.ts)}: PHQ-9 ${s.phq9.score}/27 (${bandL("phq9", s.phq9.score)}) · GAD-7 ${s.gad7.score}/21 (${bandL("gad7", s.gad7.score)})${s.phq9.ans[8] > 0 ? " · " + t("exQ9") : ""}`,
      ),
    );
    out.push("");
  }
  if (v.inc.body && d.body.length) {
    out.push(`== ${t("exBody")} ==`);
    d.body.forEach(b => out.push(`${dayName(b.ts)}: ${bodyDay(b)}`));
    out.push("");
  }
  if (v.inc.entries && d.ents.length) {
    out.push(`== ${t("exEntries")} ==`);
    d.ents.forEach(e => {
      out.push(
        `${dayName(e.ts)}, ${timeOf(e.ts)}${e.mood != null ? ` · ${t("moods")[e.mood]}` : ""}${e.edited ? ` · ${t("exEdited")}` : ""}`,
      );
      if (e.prompt) out.push(e.prompt);
      out.push(e.text);
      if (v.inc.refl && e.reflection && !e.reflection.raw)
        out.push(
          `[${t("exAiTag")}] ${e.reflection.hear} ${e.reflection.angle} ${e.reflection.yourPart || ""} ${e.reflection.step}`.trim(),
        );
      out.push("");
    });
  }
  return out.join("\n").trim();
}

// A clean printable page. The phone's print dialog offers "Save as PDF".
function exportPrint(v) {
  const d = exportData(v),
    sm = v.summary;
  const sec = (h, body) => `<section><h2>${esc(h)}</h2>${body}</section>`;
  let html = `<header><div class="pa-brand">Aura</div><h1>${t("exDocH")}</h1><p>${esc(rangeTitle(v))}</p><p class="pa-note">${t("exDocNote")}</p></header>`;
  if (sm) html += sec(`${t("exSumH")} · ${t("exAiTag")}`, exSummaryHTML(sm));
  if (v.inc.story && d.story)
    html += sec(
      t("story"),
      `<p class="pa-text">${esc(d.story.short)}</p>${d.story.fuller ? `<p class="pa-text">${esc(d.story.fuller)}</p>` : ""}`,
    );
  if (v.inc.checkins && d.screens.length)
    html += sec(
      t("exCheckins"),
      `<table><tr><th>${t("exDate")}</th><th>PHQ-9</th><th>GAD-7</th></tr>${d.screens
        .map(
          s =>
            `<tr><td>${esc(dayName(s.ts))}</td><td>${s.phq9.score}/27 · ${esc(bandL("phq9", s.phq9.score))}${s.phq9.ans[8] > 0 ? `<br><em>${t("exQ9")}</em>` : ""}</td><td>${s.gad7.score}/21 · ${esc(bandL("gad7", s.gad7.score))}</td></tr>`,
        )
        .join("")}</table>`,
    );
  if (v.inc.body && d.body.length)
    html += sec(
      t("exBody"),
      `<ul>${d.body.map(b => `<li><strong>${esc(dayName(b.ts))}:</strong> ${esc(bodyDay(b))}</li>`).join("")}</ul>`,
    );
  if (v.inc.entries && d.ents.length)
    html += sec(
      t("exEntries"),
      d.ents
        .map(
          e =>
            `<article><h3>${esc(dayName(e.ts))}, ${esc(timeOf(e.ts))}${e.mood != null ? ` · ${esc(t("moods")[e.mood])}` : ""}${e.edited ? ` · <em>${t("exEdited")}</em>` : ""}</h3>${e.prompt ? `<p><strong>${esc(e.prompt)}</strong></p>` : ""}<p class="pa-text">${esc(e.text)}</p>${
              v.inc.refl && e.reflection && !e.reflection.raw
                ? `<div class="pa-ai"><strong>${t("exAiTag")}:</strong> ${esc(e.reflection.hear)} ${esc(e.reflection.angle)} ${esc(e.reflection.yourPart || "")} ${esc(e.reflection.step)}</div>`
                : ""
            }</article>`,
        )
        .join(""),
    );
  $("printArea").innerHTML = html;
  store.set("lastExport", isoDay(Date.now()));
  window.print();
}
