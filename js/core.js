/* Aura · core.js
   The basics everything else uses: on-device storage (store), app state (language, tab, open view), and small helpers (t, esc, $, entries, fmt, toast, update). */

// store: everything Aura saves lives here, in the browser's localStorage, under keys that start
// with "aura." (for example "aura.entries"). Values are saved as JSON. If localStorage isn't
// available (some private-browsing modes), it falls back to "mem", an in-memory copy that lasts
// until the page closes. Every save also nudges sync (see sync.js), which does nothing unless
// the person has signed in.
const mem = {};
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("aura." + k);
      return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v);
    } catch (e) {
      return k in mem ? mem[k] : d;
    }
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem("aura." + k, JSON.stringify(v));
    } catch (e) {}
    if (typeof syncSoon === "function") syncSoon();
  },
  del(k) {
    delete mem[k];
    try {
      localStorage.removeItem("aura." + k);
    } catch (e) {}
  },
  clear() {
    for (const k in mem) delete mem[k];
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith("aura."))
        .forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  },
};

// App state. render() (ui.js) redraws the screen from these:
//   lang: "en" or "hi"     tab: the bottom tab that's open
//   view: an open detail screen on top of the tab, e.g. {type:"entry", id} or {type:"screen"}
//   dict / tts: browser speech-to-text and read-aloud (voice.js); null if the browser has none
let lang = HINDI ? store.get("lang", "en") : "en",
  tab = "today",
  view = null,
  sample = null,
  dict = null,
  tts = null,
  micOn = false,
  comp = { draft: "", voice: false };
// t("key"): the interface text for that key in the current language (strings.js).
const t = k => T[lang][k];
// esc(text): makes text safe to put inside HTML, so nothing a person types can run as code.
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const $ = id => document.getElementById(id);
const entries = () => store.get("entries", []);
const saveEntries = e => store.set("entries", e);
const fmt = ts =>
  new Date(ts).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const toast = m => {
  const el = $("toast");
  el.textContent = m;
  el.style.display = "block";
  clearTimeout(toast.h);
  toast.h = setTimeout(() => (el.style.display = "none"), 2600);
};

// update(id, fn): change one journal entry in place, e.g. update(id, e => { e.text = "new" }).
function update(id, fn) {
  const l = entries();
  const e = l.find(e => e.id === id);
  if (e) {
    fn(e);
    saveEntries(l);
  }
}
