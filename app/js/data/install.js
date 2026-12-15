/* Aura · install.js
   Installing Aura as an app (PWA): the install prompt, registering the offline helper (sw.js), and asking the browser to keep Aura's data. */

/* Keeping data safe: persistent storage, install, backup and restore. Nothing here talks to a server. */
const isIOS =
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let installEvt = null;
addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installEvt = e;
  if (typeof render === "function" && !view) render();
});
addEventListener("appinstalled", () => {
  installEvt = null;
  if (typeof render === "function") render();
});
if ("serviceWorker" in navigator && location.protocol.startsWith("http"))
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
async function askPersist() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted()))
      await navigator.storage.persist();
  } catch (e) {}
}
askPersist();

function installHTML() {
  if (isStandalone()) return `<p class="note">${t("instDone")}</p>`;
  return `<p class="muted" style="margin:4px 0 8px">${t("instP")}</p>${installEvt ? `<button class="primary" data-act="install">${t("instBtn")}</button>` : `<p class="note">${t(isIOS ? "instIOS" : "instOther")}</p>`}`;
}
function installNudgeHTML() {
  if (!installEvt || isStandalone() || store.get("instOff", false)) return "";
  return `<div class="card" style="border-color:var(--teal)"><h3>${t("instH")}</h3><p class="muted">${t("instP")}</p><div class="row"><button class="primary" data-act="install">${t("instBtn")}</button><button class="ghost" data-act="instOff">${t("bkLater")}</button></div></div>`;
}
