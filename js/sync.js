/* Aura · sync.js
   Optional sign-in and end-to-end encrypted sync through Supabase: passphrase, encryption, three-way merge, and the Settings section. */

const SYNC_SKIP = [
  "pin",
  "bkSnooze",
  "instOff",
  "lastBackup",
  "syncBase",
  "syncPull",
  "syncAt",
  "syncSkip",
];
let sb = null,
  syncUser = null,
  syncKey = null,
  syncVault = null,
  syncBusy = false,
  syncAgain = false,
  syncTimer = null,
  syncApplying = false,
  syncState = "",
  syncEmailAddr = "",
  syncAsked = false,
  syncConfirm = "";
const syncOn = () => !!(window.__AURA_SB || (SUPABASE_URL && SUPABASE_ANON_KEY));
async function getSb() {
  if (sb) return sb;
  if (window.__AURA_SB) return (sb = window.__AURA_SB);
  const m = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  return (sb = m.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }));
}
function syncIdb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("aura-sync", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("keys");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function keyGet(uid) {
  try {
    const db = await syncIdb();
    return await new Promise(res => {
      const q = db.transaction("keys").objectStore("keys").get(uid);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => res(null);
    });
  } catch (e) {
    return null;
  }
}
async function keyPut(uid, k) {
  const db = await syncIdb();
  await new Promise((res, rej) => {
    const tx = db.transaction("keys", "readwrite");
    tx.objectStore("keys").put(k, uid);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}
async function keyClear() {
  try {
    const db = await syncIdb();
    await new Promise(res => {
      const tx = db.transaction("keys", "readwrite");
      tx.objectStore("keys").clear();
      tx.oncomplete = res;
      tx.onerror = res;
    });
  } catch (e) {}
}
// The key can't be exported from the browser (extractable: false); it is kept in IndexedDB so this phone never asks again.
// syncDerive: turns the sync passphrase into an AES-256 key using PBKDF2 (600,000 rounds, so
// guessing passphrases is slow). The key is "non-extractable": even Aura's own code can't read it
// out, only use it. It's kept in IndexedDB so this phone doesn't ask for the passphrase again.
async function syncDerive(pass, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
// seal / unseal: encrypt and decrypt one item with AES-GCM. The item's label (like "entry:abc")
// is bound in as extra data, so the server can't swap one person's rows around without it failing.
async function seal(key, label, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // label is bound in, so rows can't be swapped
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode(label) },
    key,
    enc.encode(JSON.stringify(obj)),
  );
  return { iv: toB64(iv), data: toB64(new Uint8Array(ct)) };
}
async function unseal(key, label, iv, data) {
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64(iv), additionalData: enc.encode(label) },
    key,
    fromB64(data),
  );
  return JSON.parse(dec.decode(pt));
}
// hashOf: a short fingerprint of an item, to tell whether it changed since the last sync.
// It's only for comparing; it isn't sent anywhere.
function hashOf(v) {
  const s = JSON.stringify(v);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + "." + s.length;
}
// localRows: everything on this phone as sync rows: each journal entry is its own row
// ("entry:<id>"), and each other saved setting is one row ("k:<name>").
function localRows() {
  const rows = {},
    d = backupData();
  for (const k in d) {
    if (SYNC_SKIP.includes(k)) continue;
    if (k === "entries")
      (d.entries || []).forEach(e => {
        if (e && e.id) rows["entry:" + e.id] = e;
      });
    else rows["k:" + k] = d[k];
  }
  return rows;
}
function applyRow(label, val) {
  if (label.startsWith("entry:")) {
    const id = label.slice(6);
    const l = entries().filter(e => e.id !== id);
    if (val !== undefined) l.push(val);
    l.sort((a, b) => a.ts - b.ts);
    saveEntries(l);
  } else {
    const k = label.slice(2);
    if (SYNC_SKIP.includes(k)) return;
    if (val === undefined) store.del(k);
    else store.set(k, val);
  }
}
function syncSoon() {
  if (syncApplying || !syncUser || !syncKey) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, 2500);
}
// Three-way sync: compare this phone, the cloud, and what both agreed on last time ("base").
// syncNow: one round of syncing. It compares three versions of every item:
//   local  = what's on this phone now
//   remote = what's in the cloud (only rows changed since the last pull)
//   base   = what this phone and the cloud last agreed on (a fingerprint per item, in "syncBase")
// Step 1 (pull): for each changed cloud row, take the cloud version if this phone hasn't changed
//   that item since the last sync. If both changed, keep this phone's version (it's pushed in step 2).
//   An entry deleted here but edited elsewhere comes back, so writing is never silently lost.
// Step 2 (push): upload every item whose fingerprint differs from base: new or edited items as
//   encrypted rows, deleted items as "deleted" markers so other phones remove them too.
// Everything sent is encrypted first (seal); the server only ever sees labels and scrambled text.
async function syncNow() {
  if (!syncUser || !syncKey) return;
  if (syncBusy) {
    syncAgain = true;
    return;
  }
  syncBusy = true;
  syncState = "busy";
  let changed = false;
  try {
    const c = await getSb(),
      base = store.get("syncBase", {}),
      since = store.get("syncPull", null),
      first = !since;
    // Step 1: pull the rows that changed in the cloud since last time, 500 at a time.
    let remote = [];
    for (let from = 0; ; from += 500) {
      let q = c.from("items").select("key,iv,data,deleted,updated_at");
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q
        .order("updated_at", { ascending: true })
        .range(from, from + 499);
      if (error) throw error;
      remote = remote.concat(data || []);
      if (!data || data.length < 500) break;
    }
    let maxTs = since;
    const local = localRows();
    syncApplying = true;
    for (const r of remote) {
      if (!maxTs || r.updated_at > maxTs) maxTs = r.updated_at;
      const rv = r.deleted ? undefined : await unseal(syncKey, r.key, r.iv, r.data),
        rh = rv === undefined ? null : hashOf(rv);
      const lv = local[r.key],
        lh = lv === undefined ? null : hashOf(lv),
        bh = base[r.key] ?? null;
      const takeRemote =
        lh === bh || (lh === null && rh !== null) || (first && r.key.startsWith("k:"));
      if (takeRemote) {
        if (lh !== rh) {
          applyRow(r.key, rv);
          changed = true;
        }
        if (rh === null) delete base[r.key];
        else base[r.key] = rh;
      } else if (lh === rh) {
        if (rh === null) delete base[r.key];
        else base[r.key] = rh;
      }
    }
    syncApplying = false;
    // Step 2: push everything that changed on this phone since the last agreed version.
    const now = localRows(),
      keys = new Set([...Object.keys(now), ...Object.keys(base)]),
      push = [];
    for (const k of keys) {
      const lh = now[k] === undefined ? null : hashOf(now[k]);
      if (lh === (base[k] ?? null)) continue;
      push.push(
        lh === null
          ? { user_id: syncUser.id, key: k, iv: "", data: "", deleted: true, _h: null }
          : {
              user_id: syncUser.id,
              key: k,
              ...(await seal(syncKey, k, now[k])),
              deleted: false,
              _h: lh,
            },
      );
    }
    for (let i = 0; i < push.length; i += 200) {
      const part = push.slice(i, i + 200);
      const { error } = await c.from("items").upsert(
        part.map(({ _h, ...r }) => r),
        { onConflict: "user_id,key" },
      );
      if (error) throw error;
      part.forEach(r => {
        if (r._h === null) delete base[r.key];
        else base[r.key] = r._h;
      });
    }
    syncApplying = true;
    store.set("syncBase", base);
    if (maxTs) store.set("syncPull", maxTs);
    store.set("syncAt", Date.now());
    syncApplying = false;
    syncState = "ok";
  } catch (e) {
    syncApplying = false;
    syncState = "err";
    console.warn("Aura sync:", e);
  } finally {
    syncBusy = false;
    if (changed && !$("sheet").classList.contains("open")) render();
    refreshSyncLine();
    if (syncAgain) {
      syncAgain = false;
      syncSoon();
    }
  }
}
function refreshSyncLine() {
  const el = document.getElementById("syncLine");
  if (el) el.textContent = syncLineText();
}
function syncLineText() {
  if (syncState === "busy") return t("syncBusy");
  if (syncState === "err") return t("syncErr");
  const at = store.get("syncAt", 0);
  return at ? t("syncLast").replace("{d}", fmt(at)) : t("syncNotYet");
}
async function syncSetUser(u) {
  const prev = syncUser && syncUser.id;
  syncUser = u || null;
  if (!u) {
    syncKey = null;
    wall.data = null;
    wall.isMod = false;
    if (tab === "wall" && !view) render();
    return;
  }
  if (prev !== u.id) {
    wall.data = null; // the Wall reloads for the new account
    wall.isMod = false;
    syncKey = await keyGet(u.id);
    if (syncKey) syncNow();
    else if (!syncAsked && !store.get("syncSkip", false)) {
      syncAsked = true;
      syncPassSheet();
    }
  }
  if (!view && !$("sheet").classList.contains("open")) render();
}
async function syncInit() {
  if (!syncOn()) return;
  try {
    const c = await getSb();
    const { data } = await c.auth.getSession();
    await syncSetUser(data && data.session ? data.session.user : null);
    c.auth.onAuthStateChange((ev, s) => {
      syncSetUser(s ? s.user : null);
    });
    addEventListener("online", syncSoon);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncSoon();
    });
  } catch (e) {
    console.warn("Aura sync:", e);
  }
}
async function syncPassSheet() {
  const c = await getSb();
  const { data, error } = await c.from("vaults").select("salt,check_iv,check_data").maybeSingle();
  if (error) return toast(t("syncErr"));
  syncVault = data || null;
  syncConfirm = "";
  openSheet(
    syncVault
      ? `<h2>${t("passUnlockH")}</h2><p class="muted">${t("passUnlockP")}</p>
   <label for="sp1">${t("passL")}</label><input id="sp1" type="password" autocomplete="current-password">
   <p style="margin-top:12px"><button class="primary" data-act="syncUnlock">${t("passUnlock")}</button></p>
   <p class="note" style="margin-top:18px">${t("passForgotP")}</p><button class="ghost" data-act="syncReset" style="color:var(--coral)">${t("passForgot")}</button>
   <button class="ghost" data-act="closeSheet">${t("later")}</button>`
      : `<h2>${t("passCreateH")}</h2><p class="muted">${t("passCreateP")}</p>
   <label for="sp1">${t("passL")}</label><input id="sp1" type="password" autocomplete="new-password">
   <label for="sp2">${t("passAgain")}</label><input id="sp2" type="password" autocomplete="new-password">
   <div class="card warn" style="margin-top:12px"><p style="margin:0">${t("passWarn")}</p></div>
   <p style="margin-top:12px"><button class="primary" data-act="syncCreate">${t("passCreate")}</button></p>
   <button class="ghost" data-act="closeSheet">${t("later")}</button>`,
  );
}
async function syncUseKey(key) {
  await keyPut(syncUser.id, key);
  syncKey = key;
  syncApplying = true;
  store.del("syncBase");
  store.del("syncPull");
  syncApplying = false;
  closeSheet();
  toast(t("syncReady"));
  await syncNow();
  render();
}
function syncSettingsHTML() {
  if (!syncOn()) return "";
  if (!syncUser)
    return `<h3 style="margin-top:20px">${t("syncH")}</h3><p class="note">${t("syncP")}</p>
   <label for="syncEmail">${t("syncEmailL")}</label><div class="row"><input id="syncEmail" type="email" autocomplete="email" inputmode="email" style="flex:1;min-width:160px" value="${esc(syncEmailAddr)}"><button data-act="syncEmail">${t("syncSend")}</button></div>
   ${SYNC_GOOGLE ? `<p style="margin-top:10px"><button data-act="syncGoogle">${t("syncGoogle")}</button></p>` : ""}<p class="note">${t("syncPriv")}</p>`;
  const who = esc(t("syncWho").replace("{e}", syncUser.email || ""));
  if (!syncKey)
    return `<h3 style="margin-top:20px">${t("syncH")}</h3><p class="note">${who}</p><button class="primary" data-act="syncPass">${t("syncFinish")}</button> <button class="ghost" data-act="syncOut">${t("syncOut")}</button>`;
  return `<h3 style="margin-top:20px">${t("syncH")}</h3><p class="note">${who}<br><span id="syncLine">${syncLineText()}</span></p>
   <div class="row"><button data-act="syncNowBtn">${t("syncNow")}</button><button class="ghost" data-act="syncOut">${t("syncOut")}</button></div>
   <p style="margin-top:8px"><button class="ghost" data-act="syncDelete" style="color:var(--coral)">${syncConfirm === "del" ? t("syncDelSure") : t("syncDel")}</button></p>`;
}
