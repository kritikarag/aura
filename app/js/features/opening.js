/* Aura · opening.js
   The first-visit opening (#welcome in index.html): drifting light, one guided breath,
   three short screens, and an optional soft sound made in the browser (off by default).
   main.js decides whether to show it; "I understand, let me in" (#welcomeOk) closes it. */

const opening = (() => {
  const box = $("welcome");
  const cv = $("opSky");
  const cx = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W,
    H,
    motes = [],
    running = false,
    last = 0,
    timers = [];
  const dpr = Math.min(devicePixelRatio || 1, 2);

  // ---- drifting motes of light (stops when the opening closes or the tab is hidden) ----
  function size() {
    W = box.clientWidth || innerWidth;
    H = box.clientHeight || innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(46, (W * H) / 14000));
    motes = Array.from({ length: n }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 2.4,
      s: 0.08 + Math.random() * 0.22,
      d: Math.random() * Math.PI * 2,
      a: 0.25 + Math.random() * 0.6,
    }));
  }
  function frame(t) {
    if (!running || document.hidden) return;
    const dt = Math.min(50, t - last);
    last = t;
    cx.clearRect(0, 0, W, H);
    cx.fillStyle = getComputedStyle(cv).color; // follows light/dark theme
    for (const m of motes) {
      if (!still) {
        m.y -= m.s * dt * 0.06;
        m.d += 0.0006 * dt;
        m.x += Math.sin(m.d) * 0.08;
        if (m.y < -10) {
          m.y = H + 10;
          m.x = Math.random() * W;
        }
      }
      cx.globalAlpha = m.a * (0.6 + 0.4 * Math.sin(t / 1400 + m.d * 3));
      cx.beginPath();
      cx.arc(m.x, m.y, m.r, 0, 7);
      cx.fill();
    }
    cx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  // ---- screens ----
  const screens = [...box.querySelectorAll(".op-screen")];
  const dots = [...box.querySelectorAll("#opDots i")];
  function go(n) {
    screens.forEach((s, i) => s.classList.toggle("on", i === n));
    dots.forEach((d, i) => d.classList.toggle("on", i === n));
  }
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-op-go]");
    if (b) go(+b.dataset.opGo);
  });

  // ---- one guided breath: in 4s, hold 2s, out 5s ----
  const orb = $("opOrb"),
    cue = $("opCue"),
    sub = $("opSub"),
    btns = $("opBreathBtns");
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  function say(txt) {
    cue.textContent = txt;
    cue.classList.add("show");
  }
  $("opBreathe").addEventListener("click", () => {
    btns.style.visibility = "hidden";
    sub.textContent = "Follow the light.";
    orb.className = "op-orb in";
    say("Breathe in");
    swell(4);
    later(4000, () => say("Hold"));
    later(6000, () => {
      orb.className = "op-orb out";
      say("And let it go");
    });
    later(11000, () => {
      cue.classList.remove("show");
      sub.textContent = "That's all. You're here.";
    });
    later(13000, () => go(1));
  });

  // ---- optional soft sound: a warm pad, off until tapped ----
  let ac,
    master,
    playing = false;
  function startPad() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = 0;
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 700;
    master.connect(lp);
    lp.connect(ac.destination);
    [130.81, 196.0, 261.63, 329.63].forEach((f, i) => {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        l = ac.createOscillator(),
        lg = ac.createGain();
      o.type = "sine";
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      g.gain.value = 0.16 / (i + 1);
      l.frequency.value = 0.05 + i * 0.03;
      lg.gain.value = 0.05 / (i + 1);
      l.connect(lg);
      lg.connect(g.gain);
      o.connect(g);
      g.connect(master);
      o.start();
      l.start();
    });
    master.gain.linearRampToValueAtTime(0.5, ac.currentTime + 3);
  }
  function swell(sec) {
    if (!playing) return;
    const now = ac.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.75, now + sec);
    master.gain.linearRampToValueAtTime(0.4, now + sec + 7);
  }
  const snd = $("opSnd");
  snd.addEventListener("click", () => {
    if (!playing) {
      if (!ac) startPad();
      else {
        ac.resume();
        master.gain.linearRampToValueAtTime(0.5, ac.currentTime + 1.5);
      }
      playing = true;
      snd.textContent = "♪ Sound on";
    } else {
      master.gain.linearRampToValueAtTime(0, ac.currentTime + 1);
      playing = false;
      snd.textContent = "♪ Tap for sound";
    }
    snd.setAttribute("aria-pressed", String(playing));
  });

  return {
    start() {
      box.classList.add("open");
      size();
      running = true;
      requestAnimationFrame(frame);
    },
    // Fade out into the app, then stop the animation and the sound.
    close() {
      timers.forEach(clearTimeout);
      box.classList.add("leaving");
      if (playing) master.gain.linearRampToValueAtTime(0, ac.currentTime + 1.2);
      setTimeout(() => {
        running = false;
        box.classList.remove("open", "leaving");
        if (ac) ac.close();
      }, 800);
    },
    resize() {
      if (running) size();
    },
  };
})();
addEventListener("resize", () => opening.resize());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && $("welcome").classList.contains("open")) opening.start();
});
