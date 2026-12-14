/* Aura · main.js
   Start-up: applies the theme, shows the welcome screen or PIN lock, draws the first screen, and starts sync. */

$("palSel").addEventListener("change", e => {
  store.set("pal", e.target.value);
  applyPal();
});
$("visSel").addEventListener("change", e => {
  store.set("vis", e.target.value);
});
document.addEventListener("change", e => {
  if (e.target.id === "sceneSel") {
    store.set("vis", e.target.value);
    $("visSel").value = e.target.value;
    startScene();
  }
});
if (!HINDI) $("langBtn").hidden = true; // Hindi is paused, see HINDI in config.js
applyPal();
if (!store.get("welcomed", false)) opening.start(); // first visit: the calm opening (opening.js)
$("welcomeOk").addEventListener("click", () => {
  store.set("welcomed", true);
  opening.close();
});
if (store.get("pin", null)) {
  $("lock").classList.add("open");
  setTimeout(() => $("pinIn").focus(), 50);
}
render();
syncInit();
if (window.__AURA_SB)
  window.__aura = {
    syncNow,
    entries,
    saveEntries,
    get key() {
      return syncKey;
    },
  }; // test hook, only with the fake backend
