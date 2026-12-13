/* Aura · feedback.js
   Tester feedback: the nudge after a few entries and the feedback form (sent to Netlify Forms). */

function fbNudgeHTML() {
  if (store.get("fbDone", false) || store.get("fbNudgeOff", false) || entries().length < 3)
    return "";
  return `<div class="card" style="border-color:var(--teal)"><h3>${t("fbNudgeH")}</h3><p class="muted">${t("fbNudgeP")}</p><div class="row"><button class="primary" data-act="fb">${t("fbH")}</button><button class="ghost" data-act="fbOff">${t("fbNotNow")}</button></div></div>`;
}

function fbSheet() {
  const opt = (arr, name) =>
    `<select name="${name}" style="width:100%;font:16px Figtree,Mukta,sans-serif;min-height:44px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:8px"><option value="">${t("fbNone")}</option>${arr.map(x => `<option>${esc(x)}</option>`).join("")}</select>`;
  openSheet(`<h2>${t("fbH")}</h2><p class="muted">${t("fbIntro")}</p><form id="fbForm">
  <label>${t("fbRate")}</label><div class="row">${[1, 2, 3, 4, 5].map(n => `<label class="chip" style="display:inline-flex;align-items:center;gap:6px;margin:0;border:1px solid var(--line)"><input type="radio" name="rating" value="${n}" style="width:auto"> ${n}</label>`).join("")}</div>
  <label for="fbH1">${t("fbHelped")}</label><textarea id="fbH1" name="helped" style="min-height:80px"></textarea>
  <label for="fbC1">${t("fbConf")}</label><textarea id="fbC1" name="confusing" style="min-height:80px"></textarea>
  <label>${t("fbEx")}</label>${opt(
    Object.keys(EX).map(k => EX[k].en.n),
    "exercise",
  )}
  <label for="fbU1">${t("fbUnsafe")}</label><textarea id="fbU1" name="unsafe" style="min-height:70px"></textarea>
  <label for="fbM1">${t("fbMissing")}</label><textarea id="fbM1" name="missing" style="min-height:70px"></textarea>
  <label for="fbT1">${t("fbTg")}</label><input id="fbT1" name="telegram" autocomplete="off">
  <p id="fbMsg" class="muted" role="status"></p>
  <div class="row"><button class="primary" type="submit" id="fbBtn">${t("fbSend")}</button><button type="button" data-act="closeSheet">${t("cancel")}</button></div></form>`);
  $("fbForm").addEventListener("submit", async ev => {
    ev.preventDefault();
    const btn = $("fbBtn");
    btn.disabled = true;
    btn.textContent = t("fbSending");
    const fd = new FormData(ev.target);
    fd.append("form-name", "feedback");
    fd.append("lang", lang);
    fd.append("entries", String(entries().length));
    try {
      const r = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(fd).toString(),
      });
      if (!r.ok) throw 0;
      store.set("fbDone", true);
      $("fbForm").innerHTML =
        `<p>${t("fbThanks")}</p><button class="primary" type="button" data-act="closeSheet">${t("close")}</button>`;
      render();
    } catch (e) {
      $("fbMsg").textContent = t("fbErr");
      btn.disabled = false;
      btn.textContent = t("fbSend");
    }
  });
}
