// Skyline Courier — sound: everything synthesised, nothing downloaded.
// One clear job: a tiny WebAudio synth (engine hum, chimes, thuds) so the
// game has sound with zero audio files and zero network requests.

export function newAudio() {
  return { ctx: null, engineOsc: null, engineGain: null, muted: false };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    // Engine hum: a low sawtooth whose pitch follows the throttle.
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 55;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engineOsc.start();
  } catch {
    audio.ctx = null;
  }
  return audio.ctx;
}

export function setEngine(audio, throttle, flying) {
  if (!ensure(audio) || audio.muted) return;
  const target = flying ? 0.015 + throttle * 0.035 : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.2);
  audio.engineOsc.frequency.setTargetAtTime(48 + throttle * 55, audio.ctx.currentTime, 0.2);
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (!ensure(audio) || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playRing(audio) { blip(audio, 880, 0.18, 'sine', 0.14); blip(audio, 1318, 0.25, 'sine', 0.1, 0.08); }
export function playDelivery(audio) { blip(audio, 523, 0.15, 'triangle', 0.14); blip(audio, 659, 0.15, 'triangle', 0.14, 0.1); blip(audio, 784, 0.3, 'triangle', 0.14, 0.2); }
export function playCrash(audio) { blip(audio, 90, 0.5, 'sawtooth', 0.2); blip(audio, 55, 0.7, 'square', 0.12, 0.05); }
export function playClick(audio) { blip(audio, 660, 0.07, 'square', 0.08); }
export function playWarning(audio) { blip(audio, 440, 0.12, 'square', 0.09); blip(audio, 440, 0.12, 'square', 0.09, 0.18); }
export function toggleMute(audio) { audio.muted = !audio.muted; return audio.muted; }
