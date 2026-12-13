/* Aura · reflection.js
   AI reflection on one entry: sends it to the Worker (only when asked) and shows the reply. */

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
      }),
    });
    if (resp.status === 429) {
      box.innerHTML = `<p class="muted">${t("reflectLimit")}</p>`;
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
    const list = entries();
    const e = list.find(e => e.id === id);
    e.reflection = r;
    saveEntries(list);
    if (view && view.id === id) render();
  } catch (err) {
    box.innerHTML = `<p class="muted">${t("reflectErr")}</p><button class="primary" data-act="reflect">${t("reflectBtn")}</button>`;
  }
}
