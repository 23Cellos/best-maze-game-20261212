// Synthesised sound: every effect is a small WebAudio gesture built in code, so the game ships
// no audio files and makes no network requests. The context is created lazily on the first
// player gesture, as browsers require, and mute is a single gain change.

export function createSoundBank() {
  let context = null;
  let master = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (!context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(context.destination);
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, start, duration, type, volume, glideTo) {
    if (!ensure() || muted) return;
    const at = context.currentTime + start;
    const osc = context.createOscillator();
    const gainNode = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, at);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + duration);
    gainNode.gain.setValueAtTime(0, at);
    gainNode.gain.linearRampToValueAtTime(volume || 0.5, at + 0.012);
    gainNode.gain.exponentialRampToValueAtTime(0.001, at + duration);
    osc.connect(gainNode);
    gainNode.connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.05);
  }

  function noise(start, duration, volume, filterFrequency) {
    if (!ensure() || muted || !noiseBuffer) return;
    const at = context.currentTime + start;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency || 900;
    const gainNode = context.createGain();
    gainNode.gain.setValueAtTime(volume, at);
    gainNode.gain.exponentialRampToValueAtTime(0.001, at + duration);
    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(master);
    source.start(at);
    source.stop(at + duration + 0.05);
  }

  return {
    ensure,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = value ? 0 : 0.42;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(660, 0, 0.09, 'triangle', 0.35);
    },
    gem() {
      tone(880, 0, 0.12, 'sine', 0.4);
      tone(1318, 0.06, 0.16, 'sine', 0.35);
    },
    key() {
      tone(523, 0, 0.12, 'triangle', 0.45);
      tone(784, 0.08, 0.12, 'triangle', 0.45);
      tone(1046, 0.16, 0.22, 'triangle', 0.5);
      tone(1568, 0.16, 0.2, 'sine', 0.25);
    },
    portal() {
      tone(320, 0, 0.3, 'sawtooth', 0.12, 980);
      tone(640, 0.05, 0.3, 'sine', 0.3, 1560);
    },
    hint() {
      tone(1174, 0, 0.18, 'sine', 0.3);
      tone(1760, 0.1, 0.24, 'sine', 0.25);
    },
    hit() {
      noise(0, 0.28, 0.55, 700);
      tone(220, 0, 0.3, 'square', 0.25, 90);
    },
    door() {
      tone(392, 0, 0.16, 'triangle', 0.45);
      tone(587, 0.12, 0.16, 'triangle', 0.45);
      tone(784, 0.24, 0.3, 'triangle', 0.5);
    },
    clear() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((note, i) => tone(note, i * 0.11, 0.28, 'triangle', 0.45));
    },
    win() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318, 1568];
      notes.forEach((note, i) => tone(note, i * 0.13, 0.32, 'triangle', 0.45));
      tone(262, 0, 1.1, 'sine', 0.2);
    },
    over() {
      const notes = [392, 330, 262, 196];
      notes.forEach((note, i) => tone(note, i * 0.18, 0.34, 'triangle', 0.4));
      noise(0.1, 0.4, 0.2, 400);
    },
  };
}
