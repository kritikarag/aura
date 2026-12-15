/* Aura · pauseplan.js
   The pause plan for anger: the form and the calm one-tap view of the plan. */

function ppForm() {
  const p = store.get("pp", null) || {
    trig: "",
    signs: "",
    dos: [0, 1],
    say: t("ppSayDef"),
    back: "",
  };
  openSheet(`<h2>${t("ppH")}</h2><p class="muted">${t("ppIntro")}</p>
  <label for="ppT">${t("ppTrig")}</label><textarea id="ppT" style="min-height:70px" placeholder="${t("ppTrigPh")}">${esc(p.trig)}</textarea>
  <label for="ppS">${t("ppSigns")}</label><textarea id="ppS" style="min-height:70px" placeholder="${t("ppSignsPh")}">${esc(p.signs)}</textarea>
  <label>${t("ppDo")}</label><div class="row">${t("ppDos")
    .map(
      (x, i) =>
        `<button class="chip" data-ppdo="${i}" aria-pressed="${p.dos.includes(i)}">${x}</button>`,
    )
    .join("")}</div>
  <label for="ppY">${t("ppSay")}</label><input id="ppY" value="${esc(p.say)}">
  <label for="ppB">${t("ppBack")}</label><input id="ppB" placeholder="${t("ppBackPh")}" value="${esc(p.back)}">
  <div class="row" style="margin-top:16px"><button class="primary" data-act="ppSave">${t("ppSave")}</button><button data-act="closeSheet">${t("cancel")}</button></div>`);
}
function ppShow() {
  const p = store.get("pp", null);
  if (!p) return ppForm();
  closeSheet();
  stopMic();
  calmTool = "pause";
  calmRunning = false;
  $("calm").classList.add("open");
  $("calmDoneBtn").textContent = t("close");
  stopCalm();
  const B = $("calmBody");
  B.onclick = null;
  const tools = ["breathe", "ground", "watch"];
  B.innerHTML = `<h2>${t("ppH")}</h2>${p.signs ? `<p class="muted">${esc(p.signs)}</p>` : ""}<p style="margin:0">${t("ppNow")}</p>
  <div class="row" style="justify-content:center">${p.dos
    .map(i => {
      const tl = i === 1 ? "breathe" : i === 2 ? "ground" : null;
      return tl
        ? `<button class="primary" data-calm="${tl}">${t("ppDos")[i]}</button>`
        : `<span class="chip" style="border:1px solid var(--line)">${t("ppDos")[i]}</span>`;
    })
    .join("")}</div>
  <p style="margin:8px 0 0">${t("ppSayNow")}</p><p class="line" style="min-height:0">“${esc(p.say)}”</p>${p.back ? `<p class="muted">${esc(p.back)}</p>` : ""}
  <button class="ghost" data-act="ppEdit">${t("ppEdit")}</button>`;
}
