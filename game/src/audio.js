// Match sounds made from raw WebAudio: a kick's thump, a shoot's
// harder thump, the referee's whistle and a crowd that swells when the
// ball crosses the line. No audio files — every sound is synthesised,
// and everything is guarded so a browser that has not heard a user
// gesture yet simply stays silent instead of throwing.

export function createAudio() {
  let context = null;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
      return context;
    } catch {
      return null;
    }
  }

  function thump(frequency, duration, gainValue) {
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.45), ctx.currentTime + duration);
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      /* silent */
    }
  }

  function whistleBlasts(count) {
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      for (let i = 0; i < count; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + i * 0.22;
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.045, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.18);
      }
    } catch {
      /* silent */
    }
  }

  function crowdSwell() {
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const seconds = 1.6;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      /* silent */
    }
  }

  return {
    /** Call from a click or key press so the browser lets us play. */
    unlock() {
      ensureContext();
    },
    kick() {
      thump(150, 0.09, 0.12);
    },
    shoot() {
      thump(110, 0.14, 0.2);
    },
    tackle() {
      thump(90, 0.08, 0.08);
    },
    save() {
      thump(190, 0.1, 0.12);
    },
    whistle(count = 1) {
      whistleBlasts(count);
    },
    cheer() {
      crowdSwell();
    },
    /** Play the sound for one world event name. */
    playEvent(event) {
      if (event === 'kick') this.kick();
      else if (event === 'shoot') this.shoot();
      else if (event === 'tackle') this.tackle();
      else if (event === 'save') this.save();
      else if (event === 'whistle') this.whistle(1);
      else if (event === 'goal') {
        this.whistle(1);
        this.cheer();
      }
    },
  };
}
