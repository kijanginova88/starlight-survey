// All sound is synthesised with WebAudio: no audio files, nothing fetched.
// Every call is guarded, so the game plays on silently where audio is blocked.

let ctx = null;
let muted = false;
let thrustNodes = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
  if (!muted) unlockAudio();
  else stopThrust();
}

export function isMuted() {
  return muted;
}

/** One short tone: frequency, seconds, wave shape, volume. */
export function tone(freq, seconds, type = 'sine', volume = 0.12) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

/** A rising two-note ping: a scan answered. */
export function scanPing() {
  tone(880, 0.18, 'sine', 0.1);
  setTimeout(() => tone(1318, 0.3, 'sine', 0.1), 120);
}

/** A bright three-note chime: a discovery landed. */
export function discoveryChime() {
  tone(523, 0.16, 'triangle', 0.12);
  setTimeout(() => tone(659, 0.16, 'triangle', 0.12), 110);
  setTimeout(() => tone(784, 0.34, 'triangle', 0.13), 220);
}

/** A low clunk: docking, mining, delivering cargo. */
export function dockClunk() {
  tone(140, 0.22, 'square', 0.08);
  setTimeout(() => tone(90, 0.3, 'square', 0.07), 90);
}

export function alarm() {
  tone(220, 0.25, 'sawtooth', 0.08);
  setTimeout(() => tone(180, 0.25, 'sawtooth', 0.08), 200);
}

/** A looping filtered-noise hum while the engine burns; silent otherwise. */
export function setThrust(on, boost) {
  if (muted || !on) {
    stopThrust();
    return;
  }
  const ac = audio();
  if (!ac) return;
  try {
    if (!thrustNodes) {
      const buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ac.createGain();
      gain.gain.value = 0.0;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
      thrustNodes = { gain, filter };
    }
    thrustNodes.gain.gain.setTargetAtTime(boost ? 0.07 : 0.04, ac.currentTime, 0.1);
    thrustNodes.filter.frequency.setTargetAtTime(boost ? 640 : 320, ac.currentTime, 0.1);
  } catch {
    // Ignore.
  }
}

export function stopThrust() {
  if (!thrustNodes) return;
  try {
    thrustNodes.gain.gain.setTargetAtTime(0, audio().currentTime, 0.05);
  } catch {
    // Ignore.
  }
}
