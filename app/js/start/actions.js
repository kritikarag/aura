/* Aura · actions.js
   Taps and inputs: one listener for every button with a data-act, plus answer chips, settings switches and the PIN lock. */

// How taps work: instead of a click handler on every button, there's one listener for the whole page
// ("event delegation"). Buttons say what they do with a data attribute, e.g.
//   <button data-act="save">   -> handled below by: if (a === "save") { ... }
//   <button data-mood="2">      -> the mood chips      <button data-sc="phq9:0:3"> -> check-in answers
// To find the code for a button, search this file for its data-act name.
document.addEventListener("click", ev => {
  const b = ev.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (b.id === "helpBtn") return crisisSheet();
  // The Wall's own buttons are handled in wall.js
  const WALL_KEYS = [
    "wfilter",
    "cmwant",
    "cmtheme",
    "react",
    "replies",
    "cmreport",
    "cmreason",
    "cmdel",
    "mod",
    "cmreply",
  ];
  if (WALL_KEYS.some(k => k in d) || ["cmRetry", "cmPost", "cmStatus"].includes(d.act)) {
    wallTap(b);
    return;
  }
  if (d.calm) return openCalm(d.calm);
  if (d.fav) {
    toggleFav(d.fav);
    if ($("sheet").classList.contains("open")) return exLibSheet();
    const f = favs().includes(d.fav);
    b.setAttribute("aria-pressed", f);
    b.textContent = f ? "★ " + t("inGoTo") : "☆ " + t("addGoTo");
    return;
  }
  if (d.sc && view && view.type === "screen") {
    const [k, i, n] = d.sc.split(":");
    view.ans[k][+i] = +n;
    b.parentElement
      .querySelectorAll("[data-sc]")
      .forEach(x => x.setAttribute("aria-pressed", x === b));
    if (k === "phq9" && +i === 8) {
      const w = $("sc9");
      if (w) w.hidden = !(+n > 0);
    }
    return;
  }
  if (d.exq && view && view.type === "export") {
    // quick date ranges: last 14 days, last 30 days, since the last export
    const days = { 14: 13, 30: 29 }[d.exq];
    view.from = d.exq === "last" ? view.last : isoDay(Date.now() - days * DAY);
    view.to = isoDay(Date.now());
    view.quick = d.exq;
    view.summary = null;
    return render();
  }
  if (d.scd && view && view.type === "screen") {
    const [k, n] = d.scd.split(":");
    view.diff[k] = +n;
    b.parentElement
      .querySelectorAll("[data-scd]")
      .forEach(x => x.setAttribute("aria-pressed", x === b));
    return;
  }
  if (d.wtime !== undefined) {
    document.querySelectorAll("[data-wtime]").forEach(x => x.setAttribute("aria-pressed", x === b));
    return;
  }
  if (d.sym !== undefined) {
    const k = new Date().toDateString(),
      bl = bodyLog();
    const cur = bl[k] || [];
    const id = d.sym;
    bl[k] = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    store.set("body2", bl);
    return render();
  }
  if (d.after !== undefined) {
    const l = store.get("calmLog", []);
    l.push({ ts: Date.now(), tool: calmTool, after: +d.after });
    store.set("calmLog", l);
    document.querySelectorAll("[data-after]").forEach(x => x.setAttribute("aria-pressed", x === b));
    $("afterMsg").innerHTML =
      +d.after === 2
        ? `<p>${t("afterWorse")}</p><div class="card"><div class="big"><a href="tel:14416" style="color:inherit">14416</a></div><p class="muted">${t("tele")}</p></div>`
        : `<p>${t("afterThanks")}</p>`;
    return;
  }
  if (b.id === "setBtn") return settingsSheet();
  if (b.id === "langBtn") {
    lang = lang === "en" ? "hi" : "en";
    store.set("lang", lang);
    return render();
  }
  if (d.tab) {
    stopMic();
    if (!view && tab === "today" && $("txt")) comp.draft = $("txt").value;
    tab = d.tab;
    view = null;
    return render();
  }
  if (d.mood) {
    if ($("txt")) comp.draft = $("txt").value;
    store.set("todayMood", { i: +d.mood, d: new Date().toDateString() });
    return render();
  }
  if (d.open) {
    view = { type: "entry", id: d.open };
    return render();
  }
  if (d.promptPick !== undefined) {
    const i = +d.promptPick;
    view.draft = $("txt").value;
    view.prompt = i ? PROMPTS[lang][i - 1] : "";
    return render();
  }
  if (d.emood) {
    view.draft = $("txt").value;
    view.mood = +d.emood;
    return render();
  }
  if (d.share) {
    view.shareSel = d.share;
    return render();
  }
  if (d.want) {
    view.want = +d.want;
    const c = $("tmr");
    if (c) view.tomorrow = c.checked;
    return render();
  }
  if (d.tag) {
    const s = saveStoryFields();
    const i = +d.tag;
    s.tags = s.tags.includes(i) ? s.tags.filter(x => x !== i) : [...s.tags, i];
    store.set("story", s);
    return render();
  }
  if (d.layer) {
    saveStoryFields();
    store.set("layer", d.layer);
    view = null;
    return render();
  }
  // Reading picked for you (learn.js)
  if (d.rectopic) {
    const tags = recTags();
    store.set(
      "learnTags",
      tags.includes(d.rectopic)
        ? tags.filter(x => x !== d.rectopic)
        : (recAddTag(d.rectopic), recTags()),
    );
    return render();
  }
  if (d.recdel !== undefined) {
    store.set(
      "learnTags",
      recTags().filter((_, i) => i !== +d.recdel),
    );
    return render();
  }
  if (d.book !== undefined) return bookSheet(+d.book);
  if (d.paper !== undefined) return paperSummarise(+d.paper);
  if (d.act === "recAdd") {
    recAddTag($("recTag").value);
    return render();
  }
  if (d.act === "recGo") return recFetch();
  if (d.ltopic !== undefined) {
    learnTopic = d.ltopic || null;
    return render();
  }
  if (d.cardopen) {
    openCard = openCard === d.cardopen ? null : d.cardopen;
    return render();
  }
  if (d.cardsave) {
    const sv = store.get("savedCards", {});
    sv[d.cardsave] = !sv[d.cardsave];
    store.set("savedCards", sv);
    return render();
  }
  if (d.cardwrite) {
    const c = CARDS.find(c => c.id === d.cardwrite);
    view = { type: "new", prompt: c[lang].p, mood: null };
    return render();
  }
  if (d.suggopen) {
    tab = "learn";
    openCard = d.suggopen;
    learnTopic = null;
    openArt = false;
    view = null;
    render();
    const el = document.querySelector(`[data-cardwrite="${d.suggopen}"]`);
    if (el) el.scrollIntoView({ block: "center" });
    return;
  }
  if (d.theme) {
    store.set("circleTheme", +d.theme);
    return render();
  }
  if (d.wait) {
    const w = store.get("waitlist", {});
    w[d.wait] = true;
    store.set("waitlist", w);
    return render();
  }
  if (d.ppdo !== undefined) {
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    return;
  }
  if (d.setlang) {
    lang = d.setlang;
    store.set("lang", lang);
    render();
    return settingsSheet();
  }
  const a = d.act;
  if (!a) return;
  if (a === "new") {
    stopMic();
    view = { type: "new", prompt: d.prompt || "", mood: null };
    return render();
  }
  if (a === "newTalk") {
    view = { type: "new", prompt: "", mood: null };
    render();
    return startMic();
  }
  if (a === "mic") {
    return micOn ? stopMic() : startMic();
  }
  if (a === "listen") {
    return speakRefl();
  }
  if (a === "back") {
    stopMic();
    if (tts)
      try {
        tts.stop();
      } catch (e) {}
    const wasEntry = view && view.type === "entry";
    view = null;
    if (wasEntry) tab = "journal";
    return render();
  }
  if (a === "edit") {
    view.editing = true;
    render();
    const ta = $("editTxt");
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    return;
  }
  if (a === "editCancel") {
    view.editing = false;
    return render();
  }
  if (a === "editSave") {
    const text = $("editTxt").value.trim();
    if (!text) return toast(t("editEmpty"));
    update(view.id, e => {
      if (e.text === text) return;
      e.text = text;
      e.edited = Date.now();
      delete e.reflection;
      const sg = suggestFor(text, e.mood);
      if (sg) e.suggest = sg.id;
      else delete e.suggest;
    });
    view.editing = false;
    render();
    toast(t("editDone"));
    if (CRISIS.test(text)) gentleSheet();
    return;
  }
  if (a === "save") {
    stopMic();
    const text = $("txt").value.trim();
    if (!text) return $("txt").focus();
    const tm = store.get("todayMood", null);
    const src = view || {
      prompt: todayPromptText(),
      mood: tm && tm.d === new Date().toDateString() ? tm.i : null,
      voice: comp.voice,
    };
    const e = {
      id: Date.now().toString(36),
      ts: Date.now(),
      text,
      prompt: src.prompt,
      mood: src.mood,
      share: "private",
      voice: !!src.voice,
    };
    if (!view) comp = { draft: "", voice: false };
    const sg = suggestFor(text, e.mood);
    if (sg) e.suggest = sg.id;
    const l = entries();
    l.push(e);
    saveEntries(l);
    view = { type: "entry", id: e.id };
    render();
    if (CRISIS.test(text)) gentleSheet();
    return;
  }
  if (a === "reflect") return reflect(view.id);
  if (a === "share" && view.shareSel === "wall") {
    const x = entries().find(e => e.id === view.id),
      id = view.id,
      want = view.want ?? x.want ?? 0;
    if (!syncUser && !window.__AURA_COMMUNITY) {
      tab = "wall";
      view = null;
      render();
      return toast(t("cmSignin"));
    }
    b.disabled = true;
    b.textContent = t("cmChecking");
    cm.publish({ action: "post", text: x.text.slice(0, 2000), want })
      .catch(() => ({ ok: false, reason: "error" }))
      .then(res => {
        if (publishResult(res, "post") === true)
          update(id, e => {
            e.share = "wall";
            e.want = want;
            e.postId = res.id;
            e.postStatus = res.status;
          });
        if (view && view.id === id) view.shareSel = null;
        wall.data = null;
        render();
      });
    return;
  }
  if (a === "share") {
    const c = $("tmr");
    const tm = c ? c.checked : false;
    const sel = view.shareSel;
    update(view.id, e => {
      e.share = sel;
      e.want = view.want ?? e.want ?? 0;
      e.tomorrow = sel === "wall" && tm;
      const n = new Date();
      n.setDate(n.getDate() + 1);
      n.setHours(9, 0, 0, 0);
      e.shareAt = n.getTime();
    });
    view.shareSel = null;
    render();
    return toast(sel === "wall" ? (tm ? t("scheduled") : t("shared")) : t("circleNote"));
  }
  if (a === "unshare") {
    const x = entries().find(e => e.id === view.id);
    if (x.postId) cm.remove("post", x.postId).catch(() => {}); // take the post off the Wall
    wall.data = null;
    update(view.id, e => {
      delete e.postId;
      delete e.postStatus;
      e.share = "private";
      e.tomorrow = false;
    });
    view.shareSel = "private";
    return render();
  }
  if (a === "sendEntry") {
    const x = entries().find(e => e.id === view.id);
    return sendText(x.text);
  }
  if (a === "sendStory" || a === "copyStory") {
    saveStoryFields();
    const txt = storyText();
    return a === "sendStory"
      ? sendText(txt)
      : navigator.clipboard
          .writeText(txt)
          .then(() => toast(t("copied")))
          .catch(() => toast("—"));
  }
  if (a === "syncEmail") {
    // Signing in from the Wall is for the community only: don't ask for a sync passphrase.
    if (d.from === "wall") store.set("syncSkip", true);
    else store.del("syncSkip");
    const em = ($(d.from === "wall" ? "cmEmail" : "syncEmail").value || "").trim();
    if (!/^\S+@\S+\.\S+$/.test(em)) return toast(t("syncEmailBad"));
    syncEmailAddr = em;
    getSb()
      .then(c =>
        c.auth.signInWithOtp({
          email: em,
          options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname },
        }),
      )
      .then(({ error }) => {
        if (error) return toast(t("syncErr"));
        openSheet(`<h2>${t("codeH")}</h2><p class="muted">${esc(t("codeP").replace("{e}", em))}</p><label for="syncCode">${t("codeL")}</label><input id="syncCode" inputmode="numeric" autocomplete="one-time-code" maxlength="10">
      <p style="margin-top:12px"><button class="primary" data-act="syncCode">${t("codeBtn")}</button></p><button class="ghost" data-act="closeSheet">${t("cancel")}</button>`);
      })
      .catch(() => toast(t("syncErr")));
    return;
  }
  if (a === "syncCode") {
    const code = ($("syncCode").value || "").replace(/\s/g, "");
    if (!code) return;
    getSb()
      .then(c => c.auth.verifyOtp({ email: syncEmailAddr, token: code, type: "email" }))
      .then(({ data, error }) => {
        if (error) return toast(t("codeWrong"));
        closeSheet();
        syncAsked = false;
        syncSetUser(data.user || (data.session && data.session.user));
      })
      .catch(() => toast(t("codeWrong")));
    return;
  }
  if (a === "syncGoogle") {
    getSb().then(c =>
      c.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + location.pathname },
      }),
    );
    return;
  }
  if (a === "syncPass") {
    store.del("syncSkip");
    return syncPassSheet();
  }
  if (a === "syncCreate") {
    const p1 = $("sp1").value,
      p2 = $("sp2").value;
    if (p1.length < 8) return toast(t("passShort"));
    if (p1 !== p2) return toast(t("passMismatch"));
    b.disabled = true;
    (async () => {
      const salt = crypto.getRandomValues(new Uint8Array(16)),
        key = await syncDerive(p1, salt),
        chk = await seal(key, "check", "aura-ok");
      const c = await getSb();
      const { error } = await c.from("vaults").insert({
        user_id: syncUser.id,
        salt: toB64(salt),
        check_iv: chk.iv,
        check_data: chk.data,
      });
      if (error) throw error;
      await syncUseKey(key);
    })()
      .catch(() => toast(t("syncErr")))
      .finally(() => {
        b.disabled = false;
      });
    return;
  }
  if (a === "syncUnlock") {
    const p = $("sp1").value;
    if (!p || !syncVault) return;
    b.disabled = true;
    (async () => {
      const key = await syncDerive(p, fromB64(syncVault.salt));
      let ok = false;
      try {
        ok = (await unseal(key, "check", syncVault.check_iv, syncVault.check_data)) === "aura-ok";
      } catch (e) {}
      if (!ok) return toast(t("passWrong"));
      await syncUseKey(key);
    })()
      .catch(() => toast(t("syncErr")))
      .finally(() => {
        b.disabled = false;
      });
    return;
  }
  if (a === "syncReset") {
    if (syncConfirm !== "reset") {
      syncConfirm = "reset";
      b.textContent = t("passForgotSure");
      return;
    }
    (async () => {
      const c = await getSb();
      await c.from("items").delete().eq("user_id", syncUser.id);
      await c.from("vaults").delete().eq("user_id", syncUser.id);
      syncVault = null;
      syncPassSheet();
    })().catch(() => toast(t("syncErr")));
    return;
  }
  if (a === "syncNowBtn") {
    syncNow();
    refreshSyncLine();
    return;
  }
  if (a === "syncOut") {
    (async () => {
      clearTimeout(syncTimer);
      await keyClear();
      syncKey = null;
      syncApplying = true;
      ["syncBase", "syncPull", "syncAt"].forEach(k => store.del(k));
      syncApplying = false;
      const c = await getSb();
      await c.auth.signOut();
      syncUser = null;
      toast(t("syncOutDone"));
      closeSheet();
      render();
    })();
    return;
  }
  if (a === "syncDelete") {
    if (syncConfirm !== "del") {
      syncConfirm = "del";
      b.textContent = t("syncDelSure");
      return;
    }
    (async () => {
      const c = await getSb();
      const { error } = await c.rpc("delete_my_account");
      if (error) throw error;
      await keyClear();
      syncKey = null;
      syncApplying = true;
      ["syncBase", "syncPull", "syncAt"].forEach(k => store.del(k));
      syncApplying = false;
      try {
        await c.auth.signOut();
      } catch (e) {}
      syncUser = null;
      toast(t("syncDelDone"));
      closeSheet();
      render();
    })().catch(() => toast(t("syncErr")));
    return;
  }
  if (a === "scrStart") {
    view = {
      type: "screen",
      ans: { phq9: Array(9).fill(null), gad7: Array(7).fill(null) },
      diff: { phq9: null, gad7: null },
    };
    return render();
  }
  if (a === "scrOpen") {
    view = { type: "screenRes", ts: +b.dataset.ts };
    return render();
  }
  if (a === "scrDone") {
    const v = view,
      miss = [...v.ans.phq9, ...v.ans.gad7].some(x => x == null);
    if (miss) return toast(t("scrAll"));
    const rec = {
      ts: Date.now(),
      phq9: { ans: v.ans.phq9, score: scScore(v.ans.phq9), diff: v.diff.phq9 },
      gad7: { ans: v.ans.gad7, score: scScore(v.ans.gad7), diff: v.diff.gad7 },
    };
    store.set("screens", [...store.get("screens", []), rec]);
    view = { type: "screenRes", ts: rec.ts };
    return render();
  }
  if (a === "scrExplain") return screenExplain();
  if (a === "scrSend" || a === "scrCopy") {
    const r = store.get("screens", []).find(x => x.ts === view.ts);
    if (!r) return;
    const txt = screenSummary(r);
    return a === "scrSend"
      ? sendText(txt)
      : navigator.clipboard
          .writeText(txt)
          .then(() => toast(t("copied")))
          .catch(() => toast("—"));
  }
  if (a === "scrDelete") {
    if (b.dataset.sure !== "1") {
      b.dataset.sure = "1";
      b.textContent = t("scrDelSure");
      return;
    }
    store.set(
      "screens",
      store.get("screens", []).filter(x => x.ts !== view.ts),
    );
    view = null;
    tab = "support";
    return render();
  }
  if (a === "bkOpen") return backupSheet();
  if (a === "bkLater") {
    store.set("bkSnooze", Date.now() + 7 * 864e5);
    return render();
  }
  if (a === "instOff") {
    store.set("instOff", true);
    return render();
  }
  if (a === "install") {
    if (!installEvt) return;
    installEvt.prompt();
    installEvt.userChoice.finally(() => {
      installEvt = null;
      render();
    });
    return;
  }
  if (a === "bkSave") {
    const b = ev.target.closest("button");
    b.disabled = true;
    saveBackup($("bkPass").value)
      .then(ok => {
        if (ok) {
          toast(t("bkSaved"));
          closeSheet();
          render();
        }
      })
      .catch(() => toast("—"))
      .finally(() => {
        b.disabled = false;
      });
    return;
  }
  if (a === "bkRestore") {
    const f = $("bkFile").files[0];
    if (!f) return toast(t("bkPick"));
    restoreBackup(f, $("bkPass2").value)
      .then(() => {
        toast(t("bkDone"));
        setTimeout(() => location.reload(), 900);
      })
      .catch(k => toast(typeof k === "string" ? t(k) : t("bkBad")));
    return;
  }
  if (a === "copy") {
    const x = entries().find(e => e.id === view.id);
    navigator.clipboard
      .writeText(x.text)
      .then(() => toast(t("copied")))
      .catch(() => toast("—"));
    return;
  }
  if (a === "delete") {
    saveEntries(entries().filter(e => e.id !== view.id));
    view = null;
    tab = "journal";
    return render();
  }
  if (a === "saveStory") {
    saveStoryFields();
    render(); // redraw so the listener preview and "Send my story" appear straight away
    return toast(t("saved"));
  }
  if (a === "closeSheet") return closeSheet();
  if (a === "fb") return fbSheet();
  if (a === "fbOff") {
    store.set("fbNudgeOff", true);
    return render();
  }
  if (a === "artOpen") {
    openArt = true;
    return render();
  }
  if (a === "artBack") {
    openArt = false;
    return render();
  }
  if (a === "artWrite") {
    view = {
      type: "new",
      prompt:
        lang === "hi"
          ? "जो बात अब भी भारी लगती है, उसके बारे में 15 मिनट लिखिए: क्या हुआ, कैसा लगा, और अब इसका आपके लिए क्या मतलब है।"
          : "Write for 15 minutes about something that still weighs on you: what happened, how it felt, and what it means to you now.",
      mood: null,
    };
    openArt = false;
    return render();
  }
  if (a === "suggOff") {
    update(view.id, e => {
      e.suggest = null;
    });
    return render();
  }
  if (a === "pp") return ppShow();
  if (a === "ppEdit") {
    closeCalm();
    return ppForm();
  }
  if (a === "ppSave") {
    const dos = [...document.querySelectorAll("[data-ppdo][aria-pressed=true]")].map(
      x => +x.dataset.ppdo,
    );
    store.set("pp", {
      trig: $("ppT").value.trim(),
      signs: $("ppS").value.trim(),
      dos,
      say: $("ppY").value.trim() || t("ppSayDef"),
      back: $("ppB").value.trim(),
    });
    closeSheet();
    render();
    return toast(t("saved"));
  }
  if (a === "city") {
    const c = $("cityIn").value.trim();
    if (c) {
      store.set("city", c);
      render();
    }
    return;
  }
  if (a === "eyesStop") {
    store.set("eyes", false);
    if (tts)
      try {
        tts.stop();
      } catch (e) {}
    b.remove();
    document.querySelectorAll(".vnote").forEach(x => x.remove());
    return;
  }
  if (a === "gNext") {
    clearTimeout(calmTimer);
    if (groundNext) groundNext();
    return;
  }
  if (a === "calmDone") {
    if (calmRunning) return afterCheck();
    return closeCalm();
  }
  if (a === "stepNext") {
    if (stepNext) stepNext();
    return;
  }
  if (a === "countNext") {
    if (countNext) countNext();
    return;
  }
  if (a === "worrySave") {
    const tx = $("wTxt").value.trim();
    if (!tx) return $("wTxt").focus();
    const wi = [...document.querySelectorAll("[data-wtime]")].findIndex(
      x => x.getAttribute("aria-pressed") === "true",
    );
    const l = entries();
    l.push({
      id: Date.now().toString(36),
      ts: Date.now(),
      text: tx + "\n\n— " + t("worryTimes")[Math.max(0, wi)],
      prompt: t("worryPrompt"),
      mood: null,
      share: "private",
    });
    saveEntries(l);
    toast(t("worrySaved"));
    return afterCheck();
  }
  if (a === "exLib") return exLibSheet();
  // Export for my therapist (export.js)
  if (a === "export") return openExport(d.story === "1");
  if (a === "exSummary") return exportSummary();
  if (a === "exPdf") return exportPrint(view);
  if (a === "exShare" || a === "exCopy") {
    const txt = exportText(view);
    store.set("lastExport", isoDay(Date.now()));
    if (a === "exShare") return sendText(txt);
    navigator.clipboard
      .writeText(txt)
      .then(() => toast(t("copied")))
      .catch(() => {});
    return;
  }
  if (a === "docSum") return docSummary();
  if (a === "sumCopy") {
    navigator.clipboard
      .writeText(
        $("sumTxt").value + ($("sumNotes").value.trim() ? "\n\n" + $("sumNotes").value.trim() : ""),
      )
      .then(() => toast(t("copied")))
      .catch(() => {});
    return;
  }
  if (a === "bodyOther") return bodyOtherSheet();
  if (a === "bodyOtherSave" || a === "bodyOtherDel") {
    const text = a === "bodyOtherDel" ? "" : $("bodyOtherTxt").value.trim();
    bodyOtherSave(text);
    closeSheet();
    render();
    if (CRISIS.test(text)) gentleSheet();
    return;
  }
  if (a === "ctxSave") {
    const text = $("ctxNote").value.trim().slice(0, 400);
    if (text) store.set("context", text);
    else store.del("context");
    if (CRISIS.test(text)) return gentleSheet();
    return toast(t("ctxSaved"));
  }
  if (a === "talk") return crisisSheet();
  if (a === "copyNum") {
    navigator.clipboard
      .writeText("14416")
      .then(() => toast("14416"))
      .catch(() => {});
    return;
  }
  if (a === "pinSave") {
    const v = $("newPin").value;
    if (/^\d{4}$/.test(v)) {
      store.set("pin", v);
      settingsSheet();
    }
    return;
  }
  if (a === "pinOff") {
    store.set("pin", null);
    return settingsSheet();
  }
  if (a === "clear") {
    if (syncUser) {
      clearTimeout(syncTimer);
      keyClear();
      syncKey = null;
      getSb()
        .then(c => c.auth.signOut())
        .catch(() => {});
      syncUser = null;
    }
    store.clear();
    lang = "en";
    view = null;
    tab = "today";
    closeSheet();
    return render();
  }
});
document.addEventListener("change", ev => {
  // Export: tick boxes and the From / To dates
  if (view && view.type === "export") {
    const el = ev.target;
    if (el.matches("[data-exinc]")) {
      view.inc[el.dataset.exinc] = el.checked;
      return render();
    }
    if ((el.id === "exFrom" || el.id === "exTo") && el.value) {
      view[el.id === "exFrom" ? "from" : "to"] = el.value;
      if (view.from > view.to) view.to = view.from;
      view.quick = null;
      view.summary = null; // a summary belongs to the old range
      return render();
    }
  }
  if (ev.target.matches("[data-learnsug]")) {
    store.set("learnSuggest", ev.target.checked);
    return;
  }
  if (ev.target.matches("[data-eyes]")) {
    store.set("eyes", ev.target.checked);
    if ($("sheet").classList.contains("open")) crisisSheet();
    else render();
  }
});
$("sheet").addEventListener("click", ev => {
  if (ev.target.id === "sheet") closeSheet();
});
document.addEventListener("keydown", ev => {
  // Enter in the "your own tag" box adds the tag
  if (ev.key === "Enter" && ev.target.id === "recTag") {
    ev.preventDefault();
    recAddTag(ev.target.value);
    render();
    $("recTag") && $("recTag").focus();
    return;
  }
  if (ev.key === "Escape") {
    if ($("calm").classList.contains("open")) closeCalm();
    else closeSheet();
  }
});

$("pinIn").addEventListener("input", ev => {
  const v = ev.target.value;
  if (v.length === 4) {
    if (v === store.get("pin", null)) {
      $("lock").classList.remove("open");
      ev.target.value = "";
    } else {
      $("pinMsg").textContent = t("pinWrong");
      ev.target.value = "";
    }
  }
});
