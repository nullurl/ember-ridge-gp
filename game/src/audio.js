// Synthesized sound, no audio files: an engine hum that follows speed, a skid scrape, a
// boost chime and countdown beeps, all from WebAudio oscillators. M toggles mute.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when = 0, volume = 0.16) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    engine(speedNorm, drifting) {
      if (!ensure() || muted) {
        if (engineGain) engineGain.gain.value = 0;
        return;
      }
      if (ctx.state === 'suspended') void ctx.resume();
      engineOsc.frequency.value = 55 + speedNorm * 165 + (drifting ? 22 : 0);
      engineGain.gain.value = 0.015 + speedNorm * 0.035 + (drifting ? 0.012 : 0);
    },
    count(final) {
      beep(final ? 880 : 440, final ? 0.35 : 0.18, 0, final ? 0.22 : 0.16);
    },
    boost() {
      beep(660, 0.12, 0, 0.14);
      beep(990, 0.18, 0.09, 0.14);
    },
    lap() {
      beep(523, 0.12, 0, 0.14);
      beep(784, 0.2, 0.1, 0.14);
    },
    finish() {
      beep(523, 0.15, 0, 0.16);
      beep(659, 0.15, 0.14, 0.16);
      beep(784, 0.3, 0.28, 0.18);
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
  };
}
