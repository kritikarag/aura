/* Aura · voice.js
   Voice: speech-to-text for writing by talking, and reading text aloud, using the browser's built-in speech. */

function micUI() {
  const b = $("micBtn");
  if (!b) return;
  b.setAttribute("aria-pressed", micOn);
  b.setAttribute("aria-label", micOn ? t("stopTalk") : t("micLabel"));
  $("micState").textContent = micOn ? t("listening") : t("micHint");
  if (!micOn) $("partial").textContent = "";
}
function startMic() {
  if (!dict) {
    const s = $("micState");
    if (s) s.textContent = t("voiceOff");
    return;
  }
  (view || comp).voice = true;
  dict
    .start()
    .then(() => {})
    .catch(err => {
      micOn = false;
      micUI();
      const s = $("micState");
      if (s) s.textContent = err && err.code === "not_granted" ? t("voiceOff") : "";
    });
  micOn = true;
  micUI();
}
function stopMic() {
  if (micOn && dict) {
    dict.stop().catch(() => {});
  }
  micOn = false;
  micUI();
}
function speakRefl() {
  const sb = $("spkBtn");
  if (sb && sb.textContent === t("stopListen")) {
    try {
      tts.stop();
    } catch (e) {}
    return;
  }
  const x = entries().find(e => e.id === view.id);
  if (!x || !x.reflection || !tts) return;
  const r = x.reflection;
  const txt = r.raw || [r.hear, r.angle, r.yourPart, r.step].filter(Boolean).join("\n\n");
  tts
    .speak(txt.slice(0, 2000), {
      voice: "airy",
      rate: 0.95,
      ...(lang === "hi" || /[\u0900-\u097F]/.test(txt) ? { language: "hi" } : { language: "en" }),
    })
    .catch(() => {});
}

/* Browser speech: dictation and read-aloud */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    let rec = null,
      cbP = () => {},
      cbF = () => {},
      cbS = () => {};
    dict = {
      onPartial: f => (cbP = f),
      onFinal: f => (cbF = f),
      onState: f => (cbS = f),
      start() {
        return new Promise((res, rej) => {
          try {
            rec = new SR();
            rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
            rec.interimResults = true;
            rec.continuous = true;
            rec.onresult = e => {
              let interim = "";
              for (let i = e.resultIndex; i < e.results.length; i++) {
                const r = e.results[i];
                if (r.isFinal) cbF({ text: r[0].transcript });
                else interim += r[0].transcript;
              }
              cbP({ text: interim });
            };
            rec.onerror = e => {
              cbS({ state: "idle", reason: e.error });
              if (e.error === "not-allowed") rej({ code: "not_granted" });
            };
            rec.onend = () => cbS({ state: "idle", reason: "stopped" });
            rec.onstart = () => {
              cbS({ state: "listening" });
              res();
            };
            rec.start();
          } catch (err) {
            rej(err);
          }
        });
      },
      stop() {
        try {
          rec && rec.stop();
        } catch (e) {}
        return Promise.resolve();
      },
    };
    dict.onPartial(({ text }) => {
      const p = $("partial");
      if (p) p.textContent = text;
    });
    dict.onFinal(({ text }) => {
      const ta = $("txt");
      if (ta && text) {
        ta.value = (ta.value ? ta.value.replace(/\s*$/, " ") : "") + text.trim();
        view ? (view.draft = ta.value) : (comp.draft = ta.value);
      }
      const p = $("partial");
      if (p) p.textContent = "";
    });
    dict.onState(({ state }) => {
      micOn = state === "listening";
      micUI();
    });
  }
  if ("speechSynthesis" in window) {
    let cbS = () => {};
    tts = {
      onState: f => (cbS = f),
      stop() {
        speechSynthesis.cancel();
        cbS({ state: "idle" });
      },
      speak(text, o = {}) {
        return new Promise((res, rej) => {
          speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          const L = o.language === "hi" ? "hi-IN" : "en-IN";
          u.lang = L;
          const v =
            speechSynthesis.getVoices().find(v => v.lang === L) ||
            speechSynthesis.getVoices().find(v => v.lang.startsWith(L.slice(0, 2)));
          if (v) u.voice = v;
          u.rate = o.rate || 0.95;
          u.onstart = () => cbS({ state: "speaking" });
          u.onend = () => {
            cbS({ state: "idle" });
            res();
          };
          u.onerror = e => {
            cbS({ state: "idle" });
            rej({ code: e.error });
          };
          speechSynthesis.speak(u);
        });
      },
    };
    tts.onState(({ state }) => {
      const b = $("spkBtn");
      if (b) b.textContent = state === "speaking" ? t("stopListen") : t("listen");
    });
  }
})();
