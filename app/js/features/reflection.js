/* Aura · reflection.js
   AI reflection on one entry: sends it to the Worker (only when asked) and shows the reply. */

// Which "limit reached" message to show: just this person's daily limit, or everyone's free allowance.
async function limitMsg(resp) {
  try {
    return (await resp.json()).scope === "global" ? t("reflectLimitAll") : t("reflectLimit");
  } catch (e) {
    return t("reflectLimit");
  }
}

function reflHTML(r) {
  if (r.raw) return `<p style="white-space:pre-wrap">${esc(r.raw)}</p>`;
  return `<div class="row" style="justify-content:flex-end"><button class="chip" id="spkBtn" data-act="listen" ${tts ? "" : "hidden"}>${t("listen")}</button></div><h3>${t("hear")}</h3><p>${esc(r.hear)}</p><h3>${t("angle")}</h3><p>${esc(r.angle)}</p>${r.yourPart ? `<h3>${t("yourPart")}</h3><p>${esc(r.yourPart)}</p>` : ""}<h3>${t("step")}</h3><p>${esc(r.step)}</p>`;
}

async function reflect(id) {
  const box = $("refl");
  const all = entries();
  const x = all.find(e => e.id === id);
  if (!REFLECT_URL) {
    box.innerHTML = `<p class="muted">${t("reflectOff")}</p>`;
    return;
  }
  box.innerHTML = `<p class="muted">${t("reflecting")}</p>`;
  const recent =
    all
      .filter(e => e.id !== id)
      .slice(-3)
      .map(e => "- " + e.text.slice(0, 300))
      .join("\n") || "(none)";
  const replyLang = /[ऀ-ॿ]/.test(x.text) || lang === "hi" ? "Hindi (Devanagari script)" : "English";
  try {
    const resp = await fetch(REFLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entry: x.text.slice(0, 4000),
        prompt: x.prompt || "",
        recent,
        lang: replyLang,
        // "Things Aura should keep in mind" from Settings: only ever sent with a reflection you asked for.
        context: store.get("context", "").slice(0, 400),
      }),
    });
    if (resp.status === 429) {
      box.innerHTML = `<p class="muted">${await limitMsg(resp)}</p>`;
      return;
    }
    if (!resp.ok) throw new Error("bad");
    const res = await resp.json();
    let r;
    try {
      const m = res.text.match(/\{[\s\S]*\}/);
      r = JSON.parse(m[0]);
      if (!r.hear) throw 0;
    } catch (e) {
      r = { raw: res.text };
    }
    r.v = { prompt: res.prompt || "", model: res.model || "" }; // which prompt and model wrote this
    const list = entries();
    const e = list.find(e => e.id === id);
    e.reflection = r;
    saveEntries(list);
    if (view && view.id === id) render();
  } catch (err) {
    box.innerHTML = `<p class="muted">${t("reflectErr")}</p><button class="primary" data-act="reflect">${t("reflectBtn")}</button>`;
  }
}
