function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x1234567;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

function tone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  type: OscillatorType,
  freq: number,
  time: number,
  dur: number,
  gain: number,
) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(gain, time + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(amp);
  amp.connect(dest);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function kick(ctx: BaseAudioContext, dest: AudioNode, time: number) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(168, time);
  osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
  amp.gain.setValueAtTime(0.85, time);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
  osc.connect(amp);
  amp.connect(dest);
  osc.start(time);
  osc.stop(time + 0.3);
}

function hat(ctx: BaseAudioContext, dest: AudioNode, buffer: AudioBuffer, time: number, gain: number) {
  const src = ctx.createBufferSource();
  const bp = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  src.buffer = buffer;
  bp.type = "highpass";
  bp.frequency.value = 6500;
  amp.gain.setValueAtTime(gain, time);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
  src.connect(bp);
  bp.connect(amp);
  amp.connect(dest);
  src.start(time);
  src.stop(time + 0.06);
}

/** A short stereo loop with bass, hats, and a lead so every effect is audible. */
export async function renderDemoLoop(): Promise<AudioBuffer> {
  const sampleRate = 48000;
  const bpm = 100;
  const beat = 60 / bpm;
  const bars = 4;
  const duration = bars * 4 * beat;
  const offline = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
  const bus = offline.createGain();
  bus.gain.value = 0.85;
  const merger = offline.createChannelMerger(2);
  bus.connect(merger, 0, 0);
  bus.connect(merger, 0, 1);
  merger.connect(offline.destination);

  const hats = noiseBuffer(offline, 0.08);
  const bassNotes = [55, 55, 65.41, 82.41, 49, 55, 43.65, 82.41];
  const lead = [440, 523.25, 659.25, 587.33, 493.88, 440, 392, 523.25];

  for (let bar = 0; bar < bars; bar++) {
    const start = bar * 4 * beat;
    for (let step = 0; step < 8; step++) {
      const t = start + step * (beat / 2);
      hat(offline, bus, hats, t, step % 2 === 0 ? 0.09 : 0.045);
    }
    kick(offline, bus, start);
    kick(offline, bus, start + beat * 1.5);
    kick(offline, bus, start + beat * 2);
    kick(offline, bus, start + beat * 3.5);
    const note = bassNotes[bar % bassNotes.length] ?? 55;
    tone(offline, bus, "sawtooth", note, start, beat * 3.6, 0.11);
    tone(offline, bus, "triangle", note * 2, start, beat * 3.6, 0.04);
    const chord = [note * 4, note * 5, note * 6];
    for (const freq of chord) {
      tone(offline, bus, "triangle", freq, start, beat * 3.8, 0.035);
    }
    for (let i = 0; i < 4; i++) {
      const freq = lead[(bar * 2 + (i % 2)) % lead.length] ?? 440;
      tone(offline, bus, "square", freq, start + i * beat, beat * 0.42, 0.03);
    }
  }

  return offline.startRendering();
}
