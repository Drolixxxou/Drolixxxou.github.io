/*
  Musique d'ambiance générée en direct dans le navigateur (Web Audio).
  Aucun fichier audio, donc aucun droit d'auteur : des accords lents et
  filtrés (ré majeur 9, si mineur 9, sol majeur 7, la 6) avec quelques notes
  aiguës au hasard, passés dans une réverbération douce.
*/
(function () {
  const CHORDS = [
    [50, 57, 61, 64, 66], // Dmaj9
    [47, 54, 57, 61, 62], // Bm9
    [43, 50, 54, 59, 62], // Gmaj7
    [45, 52, 54, 59, 64]  // A6sus
  ];
  const SPARKLE = [74, 76, 78, 81, 83, 86]; // notes aiguës (pentatonique de ré)
  const CHORD_LEN = 8; // secondes par accord
  const VOLUME = 0.0275; // divisé par 2 le 2026-12-18 (avant : 0.055)

  let ctx, master, bus, timer, step = 0, on = false;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function impulse(seconds) {
    const rate = ctx.sampleRate, len = rate * seconds;
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 1400; lp.Q.value = 0.4;
    const verb = ctx.createConvolver();
    verb.buffer = impulse(5);
    const wet = ctx.createGain(); wet.gain.value = 0.7;
    const dry = ctx.createGain(); dry.gain.value = 0.45;
    bus = ctx.createGain();
    bus.connect(lp);
    lp.connect(dry).connect(master);
    lp.connect(verb).connect(wet).connect(master);
    master.connect(ctx.destination);
  }

  function voice(freq, t, dur, level, type) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    o.detune.value = (Math.random() - 0.5) * 10;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + dur + 0.1);
  }

  function playChord() {
    const t = ctx.currentTime + 0.05;
    CHORDS[step % CHORDS.length].forEach((m, i) => {
      voice(hz(m), t, CHORD_LEN + 3, i === 0 ? 0.16 : 0.09, "sine");
      voice(hz(m) * 1.002, t, CHORD_LEN + 3, 0.03, "triangle");
    });
    // une ou deux notes aiguës, discrètes
    const n = Math.random() < 0.6 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const m = SPARKLE[Math.floor(Math.random() * SPARKLE.length)];
      voice(hz(m), t + 1 + Math.random() * (CHORD_LEN - 2), 4, 0.035, "sine");
    }
    step++;
  }

  window.Ambient = {
    get isOn() { return on; },
    start() {
      if (!ctx) setup();
      ctx.resume();
      if (on) return; // déjà lancée : on réveille juste l'audio
      on = true;
      playChord();
      timer = setInterval(playChord, CHORD_LEN * 1000);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 1.2);
    },
    stop() {
      if (!ctx) return;
      on = false;
      clearInterval(timer);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    }
  };
})();
