// GELANGGANG audio: WebAudio-synthesized effects only, no audio files.
// Starts on the first user gesture; M toggles mute. A soft dusk pad loops underneath.
export function createAudio() {
  let ac = null;
  let muted = false;
  let padNodes = null;

  function ensure() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ac || muted) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(gain || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, freq) {
    if (!ac || muted) return;
    const t = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq || 1200;
    const g = ac.createGain(); g.gain.value = gain || 0.2;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t);
  }

  function startPad() {
    if (!ac || padNodes || muted) return;
    const g = ac.createGain(); g.gain.value = 0.035;
    const oscs = [110, 164.8, 220].map((f) => {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      o.connect(g); o.start();
      return o;
    });
    g.connect(ac.destination);
    padNodes = { oscs, g };
  }

  return {
    unlock() { if (ensure()) startPad(); },
    toggleMute() {
      muted = !muted;
      if (padNodes) padNodes.g.gain.value = muted ? 0 : 0.035;
      return muted;
    },
    get muted() { return muted; },
    lightHit() { noise(0.07, 0.25, 900); tone(180, 0.08, 'square', 0.1, 70); },
    heavyHit() { noise(0.12, 0.35, 500); tone(120, 0.16, 'square', 0.16, 45); },
    whoosh() { noise(0.09, 0.12, 2400); },
    block() { tone(2400, 0.05, 'square', 0.08); tone(3200, 0.04, 'square', 0.05); },
    projectile() { tone(660, 0.22, 'sine', 0.06, 990); },
    burst() { tone(220, 0.3, 'sawtooth', 0.1, 660); noise(0.2, 0.15, 1800); },
    ko() { tone(196, 0.7, 'sine', 0.3); setTimeout(() => tone(147, 0.9, 'sine', 0.25), 160); },
    blip() { tone(880, 0.06, 'sine', 0.1); },
    announce() { tone(523, 0.09, 'triangle', 0.14); setTimeout(() => tone(784, 0.12, 'triangle', 0.14), 90); },
  };
}
