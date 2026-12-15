/* Aura · ui.js
   Drawing the app: the header and tabs (renderChrome), render() which picks the screen to show, sheets (pop-ups), Settings, and colour themes. */

function renderChrome() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-t]").forEach(el => (el.textContent = t(el.dataset.t)));
  $("langBtn").textContent = lang === "en" ? "हिं" : "EN";
  $("tabs").innerHTML = ["today", "journal", "story", "learn", "wall", "support"]
    .filter(k => COMMUNITY || k !== "wall")
    .map(k => `<button data-tab="${k}" aria-current="${tab === k && !view}">${t(k)}</button>`)
    .join("");
}
function render() {
  if (!COMMUNITY && tab === "wall") tab = "today";
  renderChrome();
  const m = $("main");
  if (view && view.type === "new") m.innerHTML = newEntryHTML();
  else if (view && view.type === "entry") m.innerHTML = entryHTML(view.id);
  else if (view && view.type === "screen") m.innerHTML = screenHTML();
  else if (view && view.type === "screenRes") m.innerHTML = screenResHTML();
  else if (view && view.type === "export") m.innerHTML = exportHTML();
  else
    m.innerHTML = {
      today: todayHTML,
      journal: journalHTML,
      story: storyHTML,
      wall: wallHTML,
      support: supportHTML,
      learn: learnHTML,
    }[tab]();
  micUI();
  const key = tab + "|" + (view ? view.type + (view.id || "") : "") + (openArt ? "a" : "");
  if (key !== render.last) window.scrollTo(0, 0);
  render.last = key;
}

function openSheet(html) {
  $("sheetBody").innerHTML = html;
  $("sheet").classList.add("open");
}
function closeSheet() {
  $("sheet").classList.remove("open");
}
function crisisSheet() {
  openSheet(`<h2>${t("calmH")}</h2><p class="muted">${t("calmP")}</p>${store.get("pp", null) ? `<p><button class="primary" data-act="pp">${t("ppOpen")}</button></p>` : ""}${calmToolsHTML()}<h2 style="margin-top:24px">${t("crisisH")}</h2><p>${t("crisisP")}</p>
  <div class="card"><div class="big"><a href="tel:14416" style="color:inherit">14416</a></div><p class="muted">${t("tele")}</p><button data-act="copyNum">${t("copyNum")}</button></div>
  <div class="card"><div class="big"><a href="tel:112" style="color:inherit">112</a></div></div>
  <p>${t("trustP")}</p><button class="primary" data-act="closeSheet">${t("close")}</button>`);
}
function gentleSheet() {
  openSheet(
    `<h2>${t("gentleH")}</h2><p>${t("gentleP")}</p><div class="row"><button class="primary" data-act="talk">${t("talk")}</button><button data-act="closeSheet">${t("notNow")}</button></div>`,
  );
}
function settingsSheet() {
  const pin = store.get("pin", null);
  openSheet(`<h2>${t("setH")}</h2>${HINDI ? `<label>${t("lang")}</label><div class="row"><button class="chip" data-setlang="en" aria-pressed="${lang === "en"}">English</button><button class="chip" data-setlang="hi" aria-pressed="${lang === "hi"}">हिंदी</button></div>` : ""}
  <label for="newPin">${pin ? t("pinOn") : t("pinSet")}</label>${pin ? `<button data-act="pinOff">${t("pinOff")}</button>` : `<div class="row"><input id="newPin" inputmode="numeric" maxlength="4" type="password" style="max-width:140px"><button data-act="pinSave">${t("pinSave")}</button></div>`}
  <label class="eyes" style="margin-top:18px"><input type="checkbox" data-learnsug ${store.get("learnSuggest", true) ? "checked" : ""}> ${t("suggestSet")}</label><p class="note">${t("suggestSetP")}</p>
  <label for="ctxNote" style="margin-top:18px">${t("ctxH")}</label><p class="note" style="margin-top:0">${t("ctxP")}</p>
  <textarea id="ctxNote" maxlength="400" style="min-height:80px" placeholder="${esc(t("ctxPh"))}">${esc(store.get("context", ""))}</textarea>
  <div class="row" style="margin-top:8px"><button data-act="ctxSave">${t("save")}</button></div>
  ${syncSettingsHTML()}
  <h3 style="margin-top:20px">${t("bkH")}</h3><p class="note">${store.get("lastBackup", 0) ? esc(t("bkLast").replace("{d}", fmt(store.get("lastBackup", 0)))) : t("bkNever")}</p><button data-act="bkOpen">${t("bkBtn")}</button>
  <h3 style="margin-top:20px">${t("instH")}</h3>${installHTML()}
  <p style="margin-top:18px"><button data-act="fb">${t("feedback")}</button></p>
  <p style="margin-top:20px"><button class="danger" data-act="clear">${t("clear")}</button></p><p class="note">${t("aboutP")}</p>
  <button class="primary" data-act="closeSheet">${t("close")}</button>`);
}

function applyPal() {
  const p = store.get("pal", "sunrise");
  document.documentElement.dataset.pal = p;
  $("palSel").value = p;
  $("visSel").value = store.get("vis", "aurora");
}
