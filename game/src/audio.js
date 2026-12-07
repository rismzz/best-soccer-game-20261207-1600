// BACKYARD DERBY — Sunday Cup: synthesized sound, no audio files.
// One clear job: kick thumps, whistles, cheers and crowd noise from WebAudio.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdNodes = null;
  let crowdGain = null;

  /** Create the AudioContext on first user gesture; browsers block it before. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      startCrowd();
    } catch {
      ctx = null;
    }
  }

  /** A looped, filtered noise bed: the crowd murmuring through the match. */
  function startCrowd() {
    if (!ctx || crowdNodes) return;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.028;
    source.connect(filter).connect(crowdGain).connect(ctx.destination);
    source.start();
    crowdNodes = { source, filter };
  }

  /** A short tone with a pitch slide and a volume envelope. */
  function blip(freqFrom, freqTo, seconds, type, volume) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A burst of filtered noise, for kicks and for the crowd's roar. */
  function noise(seconds, filterFreq, volume, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t);
  }

  return {
    unlock,
    /** The boot meeting the ball: a low thump. */
    kick() {
      blip(150, 55, 0.12, 'sine', 0.5);
      noise(0.06, 900, 0.25);
    },
    /** A pass: a lighter tap. */
    pass() {
      blip(220, 140, 0.07, 'triangle', 0.22);
    },
    /** A tackle: a short scuff. */
    tackle() {
      noise(0.09, 500, 0.3);
    },
    /** A keeper's parry: glove on leather. */
    save() {
      blip(300, 120, 0.1, 'triangle', 0.3);
      noise(0.08, 1200, 0.25);
    },
    /** The referee's whistle: two peeps, or one long blast at full time. */
    whistle(long = false) {
      if (!ctx || muted) return;
      const peeps = long ? [0, 0.55] : [0, 0.22];
      for (const delay of peeps) {
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2150, t + 0.08);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
        gain.gain.setValueAtTime(0.12, t + (long ? 0.5 : 0.16));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (long ? 0.55 : 0.2));
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + (long ? 0.56 : 0.22));
      }
    },
    /** A goal: the crowd erupts, then keeps roaring. */
    cheer() {
      if (!ctx || muted) return;
      noise(1.6, 800, 0.5);
      noise(1.1, 1400, 0.3, 0.15);
      blip(520, 780, 0.5, 'sine', 0.12);
      if (crowdGain) {
        crowdGain.gain.setTargetAtTime(0.075, ctx.currentTime, 0.1);
        crowdGain.gain.setTargetAtTime(0.028, ctx.currentTime + 2.2, 1.2);
      }
    },
    /** Full time: a long whistle and the crowd's applause. */
    fullTime() {
      this.whistle(true);
      noise(1.2, 1000, 0.2, 0.3);
    },
    toggleMute() {
      muted = !muted;
      if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.028;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
