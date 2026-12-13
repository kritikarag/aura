/* Aura · calm.js
   Calm now: the exercise library, favourites, breathing and grounding exercises, eyes-closed voice and tones, Just watch scenes, and the after-check. */

function favs() {
  return store.get("favs", ["breathe", "ground", "watch"]);
}
function calmToolsHTML() {
  const on = store.get("eyes", false);
  return `<p class="note" style="margin:0 0 6px">${t("goTo")}</p><div class="calmtools">${favs()
    .map(
      k =>
        `<button data-calm="${k}">${/\s/.test(EX[k][lang].n) ? esc(EX[k][lang].n) : `<span style="white-space:nowrap">${esc(EX[k][lang].n)}</span>`}</button>`,
    )
    .join("")}</div>
  <p style="margin:8px 0 0"><button class="ghost" data-act="exLib" style="padding-left:0">${t("moreEx")} →</button></p>
  <label class="eyes"><input type="checkbox" data-eyes ${on ? "checked" : ""}> ${t("eyesL")}</label>${on ? `<p class="note">${t("eyesWarn")}</p>` : ""}`;
}
let actx = null;
function tone(f1, f2, dur) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    const o = actx.createOscillator(),
      g = actx.createGain(),
      n = actx.currentTime;
    o.type = "sine";
    o.frequency.setValueAtTime(f1, n);
    o.frequency.linearRampToValueAtTime(f2, n + dur);
    g.gain.setValueAtTime(0, n);
    g.gain.linearRampToValueAtTime(0.06, n + 0.6);
    g.gain.setValueAtTime(0.06, n + dur - 0.8);
    g.gain.linearRampToValueAtTime(0, n + dur);
    o.connect(g);
    g.connect(actx.destination);
    o.start(n);
    o.stop(n + dur);
  } catch (e) {}
}
function say(text) {
  if (!store.get("eyes", false)) return false;
  if (!tts) return false;
  tts
    .speak(text, { voice: "airy", rate: 0.85, language: lang === "hi" ? "hi" : "en" })
    .catch(() => {});
  return true;
}
function voiceOn() {
  return store.get("eyes", false);
}
let sceneRAF = 0;
function startScene(force) {
  cancelAnimationFrame(sceneRAF);
  const cv = $("wcv");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const probe = document.createElement("span");
  $("calm").appendChild(probe);
  const col = k => {
    probe.style.color = `var(${k})`;
    return getComputedStyle(probe).color;
  };
  const hex = (h, a) => {
    const c = document.createElement("canvas").getContext("2d");
    c.fillStyle = h;
    const v = c.fillStyle;
    if (v.startsWith("#")) {
      const n = parseInt(v.slice(1), 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }
    return v.replace(")", `,${a})`).replace("rgb(", "rgba(");
  };
  const C = [col("--glow1"), col("--glow2"), col("--glow3"), col("--teal")];
  const bg = col("--bg");
  probe.remove();
  const slow = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.3 : 1;
  const mode = force || store.get("vis", "aurora");
  const leafs = Array.from({ length: 9 }, (_, i) => ({
    x: Math.random(),
    y: 0.3 + Math.random() * 0.5,
    s: 0.6 + Math.random() * 0.6,
    v: 0.012 + Math.random() * 0.012,
    r: Math.random() * 6,
  }));
  let W = 0,
    H = 0;
  const size = () => {
    const r = cv.getBoundingClientRect(),
      d = devicePixelRatio || 1;
    W = r.width;
    H = r.height;
    cv.width = W * d;
    cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };
  size();
  const drops = Array.from({ length: 38 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.5 + Math.random() * 4,
    v: 0.02 + Math.random() * 0.05,
    trail: [],
  }));
  const t0 = performance.now();
  const frame = now => {
    const t = ((now - t0) / 1000) * slow;
    if (cv.clientWidth !== W) size();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (mode === "aurora") {
      ctx.globalCompositeOperation = "source-over";
      for (let k = 0; k < 4; k++) {
        const base = H * (0.32 + k * 0.1),
          amp = H * (0.08 + 0.03 * k),
          c = C[k % 3];
        for (let pass = 0; pass < 3; pass++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 6) {
            const y =
              base +
              Math.sin((x / W) * 3.2 + t * 0.25 + k * 1.7) * amp +
              Math.sin((x / W) * 7.1 - t * 0.17 + k) * amp * 0.35;
            x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.strokeStyle = hex(c, [0.1, 0.18, 0.5][pass]);
          ctx.lineWidth = [46, 22, 3][pass] * (1 + 0.15 * Math.sin(t * 0.4 + k));
          ctx.lineCap = "round";
          ctx.stroke();
        }
        for (let x = 0; x <= W; x += 4) {
          const y =
            base +
            Math.sin((x / W) * 3.2 + t * 0.25 + k * 1.7) * amp +
            Math.sin((x / W) * 7.1 - t * 0.17 + k) * amp * 0.35;
          const g = ctx.createLinearGradient(0, y - H * 0.28, 0, y);
          g.addColorStop(0, hex(c, 0));
          g.addColorStop(1, hex(c, 0.07));
          ctx.fillStyle = g;
          ctx.fillRect(x, y - H * 0.28, 4, H * 0.28);
        }
      }
    }
    if (mode === "tide") {
      for (let k = 0; k < 5; k++) {
        const base = H * (0.35 + k * 0.13),
          amp = 8 + k * 4,
          c = C[k % 4];
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 5)
          ctx.lineTo(
            x,
            base +
              Math.sin((x / W) * Math.PI * 2 * (1 + k * 0.3) + t * (0.35 - k * 0.04) + k) * amp +
              Math.sin(x / 90 - t * 0.5) * 3,
          );
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = hex(c, 0.28 + k * 0.06);
        ctx.fill();
      }
    }
    if (mode === "rain") {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hex(C[1], 0.35));
      g.addColorStop(1, hex(C[0], 0.35));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      drops.forEach(d => {
        const sp = d.r > 4 ? d.v * 3 : d.v * 0.4;
        d.y += sp * 0.016 * slow * (1 + Math.sin(t + d.x * 9) * 0.3);
        d.trail.push([d.x * W, d.y * H]);
        if (d.trail.length > 40) d.trail.shift();
        if (d.y > 1.05) {
          d.y = -0.05;
          d.x = Math.random();
          d.trail = [];
        }
        ctx.strokeStyle = hex("#ffffff", 0.35);
        ctx.lineWidth = d.r * 0.9;
        ctx.beginPath();
        d.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(d.x * W, d.y * H, d.r, 0, 7);
        ctx.fillStyle = hex("#ffffff", 0.55);
        ctx.fill();
        ctx.strokeStyle = hex(C[3], 0.35);
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }
    if (mode === "drift") {
      for (let k = 0; k < 5; k++) {
        const x = W * (0.5 + 0.36 * Math.sin(t * 0.13 * (1 + k * 0.21) + k * 2)),
          y = H * (0.5 + 0.34 * Math.cos(t * 0.11 * (1 + k * 0.17) + k)),
          r = Math.min(W, H) * (0.16 + 0.05 * Math.sin(t * 0.3 + k));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, hex(C[k % 3], 0.8));
        g.addColorStop(1, hex(C[k % 3], 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
      }
    }
    if (mode === "leaves") {
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 6)
          ctx.lineTo(x, H * (0.2 + k * 0.2) + Math.sin((x / W) * 6 + t * 0.4 + k) * 6);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = hex(C[k % 2], 0.16 + k * 0.05);
        ctx.fill();
      }
      leafs.forEach(l => {
        l.x += l.v * 0.016 * slow * 3;
        if (l.x > 1.1) {
          l.x = -0.1;
          l.y = 0.3 + Math.random() * 0.5;
        }
        const x = l.x * W,
          y = l.y * H + Math.sin(t * 0.8 + l.r) * 5;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * 0.5 + l.r) * 0.5);
        ctx.scale(l.s, l.s);
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 7, 0, 0, 7);
        ctx.fillStyle = hex(C[2], 0.85);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(14, 0);
        ctx.strokeStyle = hex(C[3], 0.45);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      });
    }
    sceneRAF = requestAnimationFrame(frame);
  };
  sceneRAF = requestAnimationFrame(frame);
}
let calmTimer = null,
  calmTool = null,
  groundNext = null,
  countNext = null;
function vib(ms) {
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch (e) {}
}
function stopCalm() {
  clearTimeout(calmTimer);
  clearInterval(calmTimer);
  calmTimer = null;
  cancelAnimationFrame(sceneRAF);
  sceneRAF = 0;
  if (tts)
    try {
      tts.stop();
    } catch (e) {}
}
function openCalm(tool) {
  closeSheet();
  stopMic();
  calmTool = tool;
  $("calm").classList.add("open");
  $("calmDoneBtn").textContent = t("done");
  const B = $("calmBody");
  stopCalm();
  calmRunning = true;
  B.onclick = null;
  const E = EX[tool] && EX[tool][lang];
  if (tool === "box")
    return breathPattern(B, [
      [t("inhale"), 4, 1, 220, 330],
      [t("holdB"), 4, 1],
      [t("exhale"), 4, 0.55, 330, 220],
      [t("holdB"), 4, 0.55],
    ]);
  if (tool === "sigh")
    return breathPattern(B, [
      [t("sighIn1"), 2.5, 0.85, 220, 300],
      [t("sighIn2"), 1, 1, 300, 340],
      [t("sighOut"), 6, 0.55, 340, 200],
      [t("restB"), 3, 0.55],
    ]);
  if (E && E.steps) return runSteps(B, E.steps, EX[tool].scene);
  if (tool === "butterfly") {
    B.innerHTML = `<p style="max-width:340px">${esc(t("bflyP"))}</p><div class="row" style="gap:40px;justify-content:center"><div id="bl" class="bub" style="width:90px;height:90px;transform:scale(.6);transition:transform .5s"></div><div id="br" class="bub" style="width:90px;height:90px;transform:scale(.6);transition:transform .5s"></div></div>`;
    eyesCtl(B);
    if (voiceOn()) say(t("bflyP"));
    let n = 0;
    calmTimer = setInterval(() => {
      const L = n % 2 === 0;
      $("bl").style.transform = `scale(${L ? 1 : 0.6})`;
      $("br").style.transform = `scale(${L ? 0.6 : 1})`;
      vib(20);
      if (voiceOn() && !tts) tone(L ? 330 : 262, L ? 330 : 262, 0.4);
      if (++n > 90) afterCheck();
    }, 1100);
    return;
  }
  if (tool === "count") {
    let n = 100;
    const draw = () => {
      B.innerHTML = `<p style="max-width:320px">${t("countP")}</p><div class="big" style="font-size:72px;font-family:Literata,serif;color:var(--teal)">${n}</div><button class="primary" data-act="countNext">${t("countNext")}</button>`;
    };
    countNext = () => {
      n -= 7;
      vib(15);
      if (n < 10) return afterCheck();
      draw();
    };
    draw();
    if (voiceOn()) say(t("countP"));
    return;
  }
  if (tool === "worry") {
    B.innerHTML = `<p style="max-width:340px">${t("worryP")}</p><textarea id="wTxt" style="max-width:380px;min-height:140px" placeholder="${t("worryPh")}"></textarea>
    <p style="margin:0">${t("worryWhen")}</p><div class="row" style="justify-content:center">${t(
      "worryTimes",
    )
      .map(
        (x, i) => `<button class="chip" data-wtime="${i}" aria-pressed="${i === 0}">${x}</button>`,
      )
      .join("")}</div><button class="primary" data-act="worrySave">${t("worrySave")}</button>`;
    return;
  }
  if (tool === "breathe") {
    B.innerHTML = `<div class="bub" id="bub"></div><h2 id="bt">${t("inhale")}</h2>`;
    const bub = $("bub"),
      bt = $("bt");
    let inP = true;
    if (voiceOn()) {
      B.insertAdjacentHTML(
        "beforeend",
        `<p class="vnote">${tts ? t("eyesOn") : t("toneNote")}</p><button class="ghost" data-act="eyesStop">${t("eyesOff")}</button>`,
      );
    }
    const step = () => {
      bub.style.transitionDuration = (inP ? 4 : 6) + "s";
      bub.style.transform = inP ? "scale(1)" : "scale(.55)";
      bt.textContent = inP ? t("inhale") : t("exhale");
      vib(inP ? 40 : 20);
      if (voiceOn() && !say(t("breatheV")[inP ? 0 : 1]))
        tone(inP ? 220 : 330, inP ? 330 : 220, inP ? 4 : 6);
      const d = inP ? 4000 : 6000;
      inP = !inP;
      calmTimer = setTimeout(step, d);
    };
    calmTimer = setTimeout(step, 300);
  }
  if (tool === "ground" && voiceOn()) {
    let lvl = 5;
    const go = () => {
      if (!lvl) {
        B.onclick = null;
        return afterCheck();
      }
      B.innerHTML = `<h2>${t("ec" + lvl)}</h2><button data-act="gNext">${t("next")}</button>${tts ? "" : `<p class="vnote">${t("toneNote")}</p>`}<button class="ghost" data-act="eyesStop">${t("eyesOff")}</button>`;
      if (!say(t("ec" + lvl))) tone(392, 392, 1.5);
      const l = lvl;
      lvl--;
      clearTimeout(calmTimer);
      calmTimer = setTimeout(go, l === 3 ? 24000 : 18000);
    };
    groundNext = go;
    go();
    tool = "_";
  }
  if (tool === "ground") {
    let lvl = 5,
      got = 0;
    const draw = () => {
      B.innerHTML = `<h2>${t("g" + lvl)}</h2><p class="muted">${t("gTap")}</p><div class="stars">${Array.from({ length: lvl }, (_, i) => `<button data-star="${i}" aria-pressed="${i < got}" aria-label="${i + 1}">${i < got ? "✓" : ""}</button>`).join("")}</div>`;
    };
    B.onclick = ev => {
      const b = ev.target.closest("[data-star]");
      if (!b || b.getAttribute("aria-pressed") === "true") return;
      got++;
      vib(15);
      if (got >= lvl) {
        lvl--;
        got = 0;
        if (!lvl) {
          B.onclick = null;
          return afterCheck();
        }
      }
      draw();
    };
    draw();
  } else B.onclick = null;
  if (tool === "watch") {
    const L = t("watchLines");
    let i = 0;
    B.innerHTML = `<canvas id="wcv" aria-hidden="true"></canvas><p class="line" id="wl">${esc(L[0])}</p>
    <label class="scene note">Scene <select id="sceneSel">${["aurora", "tide", "rain", "drift"].map(v => `<option value="${v}" ${v === store.get("vis", "aurora") ? "selected" : ""}>${{ aurora: "Aurora", tide: "Slow tide", rain: "Rain on glass", drift: "Drifting lights" }[v]}</option>`).join("")}</select></label>`;
    startScene();
    if (voiceOn()) {
      say(L[0]);
      B.insertAdjacentHTML(
        "beforeend",
        `<button class="ghost" data-act="eyesStop">${t("eyesOff")}</button>`,
      );
    }
    calmTimer = setInterval(
      () => {
        const el = $("wl");
        if (!el) return;
        el.style.opacity = 0;
        setTimeout(() => {
          i = (i + 1) % L.length;
          el.textContent = L[i];
          el.style.opacity = 1;
          if (voiceOn()) say(L[i]);
        }, 1200);
      },
      voiceOn() ? 10000 : 7000,
    );
  }
}
function afterCheck() {
  stopCalm();
  const B = $("calmBody");
  B.onclick = null;
  $("calmDoneBtn").textContent = t("close");
  calmRunning = false;
  const k = calmTool,
    fav = EX[k] && favs().includes(k);
  B.innerHTML = `<h2>${t("afterQ")}</h2><div class="row" style="justify-content:center">${t("after")
    .map((a, i) => `<button class="chip" data-after="${i}">${a}</button>`)
    .join("")}</div><div id="afterMsg"></div>
  ${EX[k] ? `<button class="chip" data-fav="${k}" aria-pressed="${fav}">${fav ? "★ " + t("inGoTo") : "☆ " + t("addGoTo")}</button>` : ""}`;
}
function closeCalm() {
  stopCalm();
  calmRunning = false;
  $("calm").classList.remove("open");
  calmTool = null;
  render();
}
function exLibSheet() {
  const f = favs();
  openSheet(`<h2>${t("exLibH")}</h2><p class="muted">${t("exLibP")}</p>
  ${Object.keys(EX_CATS.en)
    .map(
      c =>
        `<h3 style="margin-top:16px">${EX_CATS[lang][c]}</h3>${Object.keys(EX)
          .filter(k => EX[k].cat === c)
          .map(
            k => `<div class="card" style="margin-bottom:8px;padding:12px 14px">
   <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><strong>${esc(EX[k][lang].n)}</strong><button class="chip" data-fav="${k}" aria-pressed="${f.includes(k)}" aria-label="${t("addGoTo")}">${f.includes(k) ? "★" : "☆"}</button></div>
   <p class="muted" style="margin:2px 0 8px">${esc(EX[k][lang].d)}</p><button data-calm="${k}">${t("tryEx")}</button></div>`,
          )
          .join("")}`,
    )
    .join("")}
  <p style="margin-top:14px"><button class="primary" data-act="closeSheet">${t("close")}</button></p>`);
}
function toggleFav(k) {
  let f = favs();
  f = f.includes(k) ? f.filter(x => x !== k) : [...f, k];
  if (!f.length) f = ["breathe"];
  store.set("favs", f);
}
let calmRunning = false;
function eyesCtl(B) {
  if (voiceOn())
    B.insertAdjacentHTML(
      "beforeend",
      `${tts ? "" : `<p class="vnote">${t("toneNote")}</p>`}<button class="ghost" data-act="eyesStop">${t("eyesOff")}</button>`,
    );
}
function breathPattern(B, seq) {
  B.innerHTML = `<div class="bub" id="bub"></div><h2 id="bt"></h2>`;
  eyesCtl(B);
  const bub = $("bub"),
    bt = $("bt");
  let i = 0;
  const step = () => {
    const [lab, sec, sc, f1, f2] = seq[i % seq.length];
    bub.style.transitionDuration = sec + "s";
    bub.style.transform = `scale(${sc})`;
    bt.textContent = lab;
    vib(25);
    if (voiceOn() && !say(lab)) if (f1) tone(f1, f2, sec);
    i++;
    calmTimer = setTimeout(step, sec * 1000);
  };
  calmTimer = setTimeout(step, 300);
}
function runSteps(B, steps, scene) {
  let i = 0;
  const go = () => {
    clearTimeout(calmTimer);
    if (i >= steps.length) return afterCheck();
    const [txt, sec] = steps[i];
    B.innerHTML = `${scene ? `<canvas id="wcv" aria-hidden="true" style="height:min(32vh,260px)"></canvas>` : `<div class="bub" style="width:150px;height:150px;transform:scale(.8);animation:breathe 8s ease-in-out infinite"></div>`}<h2 class="line" style="min-height:0">${esc(txt)}</h2><p class="note">${i + 1} / ${steps.length}</p><button data-act="stepNext">${t("next")}</button>`;
    eyesCtl(B);
    if (scene) startScene(scene);
    if (voiceOn() && !say(txt)) tone(392, 392, 1.2);
    i++;
    calmTimer = setTimeout(go, sec * 1000 * (voiceOn() ? 1.3 : 1));
  };
  stepNext = go;
  go();
}
let stepNext = null;
