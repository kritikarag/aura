/* Aura · support.js
   The Support tab: helplines, the mood check-in card, the steps to trained help, and (when COMMUNITY is on) circles and meetups. */

function supportHTML() {
  const wl = store.get("waitlist", {}),
    th = store.get("circleTheme", null),
    city = store.get("city", "");
  const wbtn = k =>
    wl[k]
      ? `<button class="chip" disabled>${t("onList")}</button>`
      : `<button class="primary" data-wait="${k}">${t("waitlist")}</button>`;
  const lastScr = store.get("screens", []).slice(-1)[0];
  return `<h1>${t("supH")}</h1><p class="muted">${t(COMMUNITY ? "supP" : "supPLocal")}</p>
  <div class="card"><h2>${t("scrH")}</h2><p class="muted">${t("scrP")}</p>${lastScr ? `<p class="note">${esc(t("scrLast").replace("{d}", fmt(lastScr.ts)))} · PHQ-9 ${lastScr.phq9.score} · GAD-7 ${lastScr.gad7.score} <button class="ghost" data-act="scrOpen" data-ts="${lastScr.ts}">${t("scrView")}</button></p>` : ""}<button class="primary" data-act="scrStart">${t(lastScr ? "scrAgainBtn" : "scrStart")}</button></div>
  ${
    COMMUNITY
      ? `<div class="card"><h2>${t("circH")}</h2><p>${t("circP")}</p><p class="muted">${t("screenP")}</p><label style="margin-top:4px">${t("pickTheme")}</label>
   <div class="row">${t("themes")
     .map(
       (x, i) =>
         `<button class="chip" data-theme="${i}" aria-pressed="${th === i}">${esc(x)}</button>`,
     )
     .join("")}</div>
   <p style="margin-top:14px">${th === null ? `<button class="primary" disabled>${t("waitlist")}</button>` : wbtn("circle" + th)}</p></div>
  <div class="card"><h2>${t("meetH")}</h2><p>${t("meetP")}</p><ul style="padding-left:20px;margin:0 0 12px">${t(
    "meetRules",
  )
    .map(r => `<li>${esc(r)}</li>`)
    .join("")}</ul>
   ${city ? `<p class="muted">${esc(t("cityOn").replace("{c}", city))}</p>` : `<div class="row"><input id="cityIn" placeholder="${t("cityPh")}" style="flex:1;min-width:140px"><button class="primary" data-act="city">${t("notifyCity")}</button></div>`}</div>`
      : ""
  }
  <div class="card"><h2>${t("proH")}</h2><p>${t("proP")}</p>
   ${t("steps")
     .map(
       (st, i) =>
         `<div style="border-top:1px solid var(--line);padding:12px 0"><div class="row" style="justify-content:space-between"><strong>${i + 1}. ${esc(st[0])}</strong><span class="mood" style="margin:0">${esc(st[2])}</span></div><p class="muted" style="margin:4px 0 8px">${esc(st[1])}</p>${COMMUNITY ? wbtn("pro" + i) : ""}</div>`,
     )
     .join("")}</div>
  <div class="card warn"><p style="margin:0">${t("freeNow")}</p></div>`;
}
