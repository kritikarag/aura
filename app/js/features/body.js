/* Aura · body.js
   Body check-in: symptom chips, 14-day patterns, the fixed "worth showing a doctor" rules, and the doctor summary. */

function bodyStats() {
  const bl = store.get("body", {}),
    cnt = Array(7).fill(0);
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() - i * 864e5).toDateString();
    (bl[d] || []).forEach(s => cnt[s]++);
  }
  return cnt;
}
function needsDoctor(c) {
  return c[6] >= 2 || (c[3] >= 1 && c[6] >= 1) || c.some(n => n >= 7);
}
function bodyCardHTML() {
  const today = store.get("body", {})[new Date().toDateString()] || [],
    c = bodyStats(),
    S = t("bodySyms");
  const pats = c
    .map((n, i) => (n >= 3 ? t("bodyPattern").replace("{s}", S[i]).replace("{n}", n) : null))
    .filter(Boolean);
  return `<div class="card"><h3>${t("bodyQ")}</h3><p class="note" style="margin-top:0">${t("bodyHint")}</p><div class="row">${S.map((x, i) => `<button class="chip" data-sym="${i}" aria-pressed="${today.includes(i)}">${x}</button>`).join("")}</div>
  ${pats.length ? `<ul class="muted" style="padding-left:20px;margin:12px 0 0">${pats.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
  ${today.includes(2) && !today.includes(6) && c[6] === 0 ? `<p class="note" style="margin-top:10px">${t("moveTip")}</p>` : ""}
  ${
    needsDoctor(c)
      ? `<div class="card warn" style="margin:12px 0 0"><strong>${t("docH")}</strong><p style="margin:6px 0 10px">${t("docP")}</p><button class="primary" data-act="docSum">${t("docSum")}</button>
   <p style="margin:14px 0 4px"><strong>${t("urgentH")}</strong></p><ul style="padding-left:20px;margin:0">${t(
     "urgent",
   )
     .map(u => `<li>${u}</li>`)
     .join("")}</ul><p class="note">${t("urgentCall")}</p></div>`
      : ""
  }</div>`;
}
function docSummary() {
  const c = bodyStats(),
    S = t("bodySyms"),
    lines = c
      .map((n, i) => (n ? `- ${S[i]}: ${n}/14 ${lang === "hi" ? "दिन" : "days"}` : null))
      .filter(Boolean);
  const ml = entries()
    .filter(e => Date.now() - e.ts < 14 * 864e5 && e.mood != null)
    .map(e => e.mood);
  const mc = t("moods")
    .map((m, i) => `${m} ${ml.filter(x => x === i).length}`)
    .join(", ");
  const txt = `${t("sumIntro")}\n${lines.length ? lines.join("\n") : t("sumNone")}\n${t("sumMood")} ${mc}`;
  openSheet(`<h2>${t("sumH")}</h2><p class="muted">${t("sumP")}</p><textarea id="sumTxt" style="min-height:170px">${esc(txt)}</textarea>
  <label for="sumNotes">${t("sumNotes")}</label><textarea id="sumNotes" style="min-height:80px"></textarea>
  <div class="row" style="margin-top:12px"><button class="primary" data-act="sumCopy">${t("sumCopy")}</button><button data-act="closeSheet">${t("close")}</button></div>`);
}
