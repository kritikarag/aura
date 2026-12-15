/* Aura · today.js
   The Today screen: mood check-in, today's prompt, the composer and the cards shown on the home screen. */

function todayPromptText() {
  return PROMPTS[lang][new Date().getDate() % PROMPTS[lang].length];
}

function todayHTML() {
  const e = entries(),
    mood = store.get("todayMood", null);
  const p = todayPromptText();
  const old = e.length > 1 ? e[e.length - 1] : null;
  return `${installNudgeHTML() || bkNudgeHTML() || fbNudgeHTML()}<h1>${t("hello")}</h1>
  <div class="glow" aria-hidden="true"><span>${t("breathe")}</span></div>
  <div class="card"><h3>${t("calmNow")}</h3>${calmToolsHTML()}<p style="margin:12px 0 0"><button data-act="pp">${store.get("pp", null) ? t("ppOpen") : t("ppMake")}</button></p>${(() => {
    const n = store.get("calmLog", []).filter(c => Date.now() - c.ts < 7 * 864e5).length;
    return n
      ? `<p class="note" style="margin-top:10px">${t("calmWeek").replace("{n}", n)}</p>`
      : "";
  })()}</div>
  ${bodyCardHTML()}
  <div class="card"><h3>${t("moodQ")}</h3><div class="row">${t("moods")
    .map(
      (m, i) =>
        `<button class="chip" data-mood="${i}" aria-pressed="${mood && mood.d === new Date().toDateString() && mood.i === i}">${m}</button>`,
    )
    .join("")}</div></div>
  <div class="card"><p class="muted">${t("todayPrompt")}</p><h2>${esc(p)}</h2>${composerHTML(comp.draft)}</div>
  ${(() => {
    const c = CARDS[new Date().getDate() % CARDS.length];
    return `<button class="card entry" data-tab="learn"><small>${t("todayCard")} · ${esc(TOPICS[lang][c.topic])}</small><strong>${esc(c[lang].t)}</strong></button>`;
  })()}
  <div class="card"><h3>${t("lookback")}</h3>${old ? `<p class="muted">${fmt(old.ts)}</p><p>${esc(old.text.slice(0, 180))}${old.text.length > 180 ? "…" : ""}</p><button data-open="${old.id}">${t("journal")} →</button>` : `<p class="muted">${t("lookbackNone")}</p>`}</div>
  <div class="card"><h3>${t("fbH")}</h3><p class="muted">${store.get("fbDone", false) ? t("fbThanks") : t("fbCardP")}</p><button class="primary" data-act="fb">${t("fbH")}</button></div>
  <p class="note">${t("proto")}</p>`;
}
