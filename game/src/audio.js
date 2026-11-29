// Tiny synthesized sound effects (WebAudio, no audio files). Created lazily on the
// first key press so autoplay rules never block the page; M toggles mute.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noise(dur, vol, freq) {
    const c = ensure();
    if (!c || muted || !noiseBuf) return;
    try {
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start();
      src.stop(c.currentTime + dur);
    } catch { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    click() { tone(660, 0.07, 'square', 0.08); },
    whoosh() { noise(0.16, 0.16, 1400); },
    hit(light) { tone(light ? 190 : 120, light ? 0.09 : 0.16, 'sine', light ? 0.22 : 0.32, 55); noise(0.08, 0.14, 900); },
    block() { tone(320, 0.06, 'triangle', 0.12, 240); },
    special() { tone(220, 0.3, 'sawtooth', 0.14, 880); noise(0.25, 0.1, 2400); },
    ko() { tone(90, 0.7, 'sine', 0.4, 30); noise(0.5, 0.22, 300); },
    round() { tone(523, 0.1, 'square', 0.12); setTimeout(() => tone(784, 0.14, 'square', 0.12), 110); },
  };
}
