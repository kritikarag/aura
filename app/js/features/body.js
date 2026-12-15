/* Aura · body.js
   Body check-in: a few everyday options plus "Something else" in your own words, 14-day patterns,
   the fixed "worth showing a doctor" rule, and the doctor summary. */

// Saved by id, so the wording can change without touching anyone's history.
// The labels are bodySyms in strings.js, in this order.
const BODY_IDS = ["sleep", "appetite", "energy", "head", "stomach"];
const bodyName = id => t("bodySyms")[BODY_IDS.indexOf(id)] || id;

// Check-ins by day: { "Mon Dec 14 2026": ["sleep", "energy"] }.
// Older versions saved numbers and two more options (hair fall, weight loss); those are dropped.
function bodyLog() {
  const saved = store.get("body2", null);
  if (saved) return saved;
  const old = store.get("body", {}),
    byNumber = { 0: "sleep", 1: "appetite", 2: "energy", 4: "head", 5: "stomach" },
    log = {};
  for (const [day, syms] of Object.entries(old)) {
    const ids = syms.map(i => byNumber[i]).filter(Boolean);
    if (ids.length) log[day] = ids;
  }
  store.set("body2", log);
  store.del("body");
  return log;
}
// "Something else" notes by day: { "Mon Dec 14 2026": "jaw pain after waking" }.
const bodyNotes = () => store.get("bodyNotes", {});

function bodyStats() {
  const bl = bodyLog(),
    cnt = BODY_IDS.map(() => 0);
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() - i * 864e5).toDateString();
    (bl[d] || []).forEach(id => BODY_IDS.includes(id) && cnt[BODY_IDS.indexOf(id)]++);
  }
  return cnt;
}
// One simple rule: anything noticed on 7 or more of the last 14 days is worth showing a doctor.
function needsDoctor(c) {
  return c.some(n => n >= 7);
}
function bodyCardHTML() {
  const day = new Date().toDateString(),
    today = bodyLog()[day] || [],
    note = bodyNotes()[day] || "",
    c = bodyStats(),
    S = t("bodySyms");
  const pats = c
    .map((n, i) => (n >= 3 ? t("bodyPattern").replace("{s}", S[i]).replace("{n}", n) : null))
    .filter(Boolean);
  return `<div class="card"><h3>${t("bodyQ")}</h3><p class="note" style="margin-top:0">${t("bodyHint")}</p><div class="row">${S.map((x, i) => `<button class="chip" data-sym="${BODY_IDS[i]}" aria-pressed="${today.includes(BODY_IDS[i])}">${x}</button>`).join("")}<button class="chip" data-act="bodyOther" aria-pressed="${!!note}">${t("bodyOther")}</button></div>
  ${note ? `<p class="note" style="margin-top:8px">${t("bodyOtherToday")} ${esc(note)}</p>` : ""}
  ${pats.length ? `<ul class="muted" style="padding-left:20px;margin:12px 0 0">${pats.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
  ${today.includes("energy") ? `<p class="note" style="margin-top:10px">${t("moveTip")}</p>` : ""}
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
      .filter(Boolean),
    since = Date.now() - 14 * 864e5,
    notes = Object.entries(bodyNotes())
      .filter(([d, txt]) => txt && new Date(d).getTime() >= since)
      .sort((a, b) => new Date(a[0]) - new Date(b[0]))
      .map(
        ([d, txt]) =>
          `- ${new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: ${txt}`,
      );
  const ml = entries()
    .filter(e => Date.now() - e.ts < 14 * 864e5 && e.mood != null)
    .map(e => e.mood);
  const mc = t("moods")
    .map((m, i) => `${m} ${ml.filter(x => x === i).length}`)
    .join(", ");
  const txt = `${t("sumIntro")}\n${lines.length || notes.length ? lines.join("\n") : t("sumNone")}${notes.length ? `\n${t("sumOther")}\n${notes.join("\n")}` : ""}\n${t("sumMood")} ${mc}`;
  openSheet(`<h2>${t("sumH")}</h2><p class="muted">${t("sumP")}</p><textarea id="sumTxt" style="min-height:170px">${esc(txt)}</textarea>
  <label for="sumNotes">${t("sumNotes")}</label><textarea id="sumNotes" style="min-height:80px"></textarea>
  <div class="row" style="margin-top:12px"><button class="primary" data-act="sumCopy">${t("sumCopy")}</button><button data-act="closeSheet">${t("close")}</button></div>`);
}

// "Something else": a few words in the person's own terms, for today.
function bodyOtherSheet() {
  const note = bodyNotes()[new Date().toDateString()] || "";
  openSheet(`<h2>${t("bodyOtherH")}</h2><p class="muted">${t("bodyOtherP")}</p>
  <textarea id="bodyOtherTxt" maxlength="200" style="min-height:90px">${esc(note)}</textarea>
  <div class="row" style="margin-top:12px"><button class="primary" data-act="bodyOtherSave">${t("save")}</button>${note ? `<button data-act="bodyOtherDel">${t("bodyOtherDel")}</button>` : ""}<button data-act="closeSheet">${t("close")}</button></div>`);
}
function bodyOtherSave(text) {
  const notes = bodyNotes(),
    day = new Date().toDateString();
  if (text) notes[day] = text.slice(0, 200);
  else delete notes[day];
  store.set("bodyNotes", notes);
}
