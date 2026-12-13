/* Aura · backup.js
   Backup and restore: builds a backup file (optionally encrypted with a passphrase), restores it, and the gentle reminder to back up. */

const enc = new TextEncoder(),
  dec = new TextDecoder();
const toB64 = u => {
  let s = "";
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
};
const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const BK_SKIP = ["pin", "bkSnooze", "instOff", "syncBase", "syncPull", "syncAt"]; // never put the PIN in a backup
// backupData: every "aura." value on this phone except the ones in BK_SKIP (the PIN and
// device-only bookkeeping). Used for backups and, through localRows(), for sync.
function backupData() {
  const d = {};
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith("aura."))
      .forEach(k => {
        try {
          d[k.slice(5)] = JSON.parse(localStorage.getItem(k));
        } catch (e) {}
      });
  } catch (e) {}
  for (const k in mem) if (!(k in d)) d[k] = mem[k];
  BK_SKIP.forEach(k => delete d[k]);
  return d;
}
async function bkKey(pass, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
// makeBackup: the backup file's text. Without a passphrase it's plain JSON. With one, the data is
// encrypted with AES-GCM using a key from PBKDF2 (250,000 rounds, random salt), so the file is
// unreadable without the passphrase.
async function makeBackup(pass) {
  const out = { app: "aura", version: 1, created: new Date().toISOString() },
    data = backupData();
  if (!pass) return JSON.stringify({ ...out, encrypted: false, data });
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await bkKey(pass, salt),
    enc.encode(JSON.stringify(data)),
  );
  return JSON.stringify({
    ...out,
    encrypted: true,
    salt: toB64(salt),
    iv: toB64(iv),
    data: toB64(new Uint8Array(ct)),
  });
}
async function readBackup(text, pass) {
  let o;
  try {
    o = JSON.parse(text);
  } catch (e) {
    throw "bkBad";
  }
  if (!o || o.app !== "aura" || !o.data) throw "bkBad";
  if (!o.encrypted) return o.data;
  if (!pass) throw "bkNeedPass";
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(o.iv) },
      await bkKey(pass, fromB64(o.salt)),
      fromB64(o.data),
    );
    return JSON.parse(dec.decode(pt));
  } catch (e) {
    throw "bkWrong";
  }
}
async function saveBackup(pass) {
  const name = "aura-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  const file = new File([await makeBackup(pass)], name, { type: "application/json" });
  let done = false;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      done = true;
    } catch (e) {
      if (e && e.name === "AbortError") return false;
    }
  }
  if (!done) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  store.set("lastBackup", Date.now());
  return true;
}
// restoreBackup: replaces this phone's data with the backup's, keeping the current PIN.
// readBackup throws a message key (bkBad, bkNeedPass, bkWrong) that the caller shows as a toast.
async function restoreBackup(file, pass) {
  const data = await readBackup(await file.text(), pass);
  const pin = store.get("pin", null);
  store.clear();
  for (const k in data) store.set(k, data[k]);
  if (pin) store.set("pin", pin);
  store.set("welcomed", true);
  store.set("lastBackup", Date.now());
}

// bkNudgeHTML: the "Keep your journal safe" card on Today: after 3 entries with no backup, or a
// week after the last backup if there are newer entries. Hidden for people who use sync.
function bkNudgeHTML() {
  if (syncUser && syncKey) return "";
  const last = store.get("lastBackup", 0),
    n = entries().length,
    newer = entries().some(e => e.ts > last);
  if (!n || !newer || Date.now() < store.get("bkSnooze", 0)) return "";
  if (last ? Date.now() - last < 7 * 864e5 : n < 3) return "";
  return `<div class="card" style="border-color:var(--teal)"><h3>${t("bkNudgeH")}</h3><p class="muted">${t("bkNudgeP")}</p><div class="row"><button class="primary" data-act="bkOpen">${t("bkNow")}</button><button class="ghost" data-act="bkLater">${t("bkLater")}</button></div></div>`;
}

function backupSheet() {
  const last = store.get("lastBackup", 0);
  openSheet(`<h2>${t("bkH")}</h2><p class="muted">${t("bkP")}</p>
  <label for="bkPass">${t("bkPassL")}</label><input id="bkPass" type="password" autocomplete="new-password"><p class="note">${t("bkPassH")}</p>
  <p style="margin-top:12px"><button class="primary" data-act="bkSave">${t("bkSave")}</button></p>
  <p class="note">${last ? esc(t("bkLast").replace("{d}", fmt(last))) : t("bkNever")}</p>
  <h3 style="margin-top:22px">${t("bkRestoreH")}</h3><p class="muted">${t("bkRestoreP")}</p>
  <label for="bkFile">${t("bkFileL")}</label><input id="bkFile" type="file" accept=".json,application/json">
  <label for="bkPass2">${t("bkPass2L")}</label><input id="bkPass2" type="password" autocomplete="current-password">
  <p style="margin-top:12px"><button data-act="bkRestore" style="color:var(--coral)">${t("bkRestore")}</button></p>
  <button class="ghost" data-act="closeSheet">${t("close")}</button>`);
}
