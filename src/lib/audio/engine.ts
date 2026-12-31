import { renderDemoLoop } from "@/lib/audio/demo";
import { BANDS, type Effects } from "@/lib/audio/profiles";
import { CLARITY_DB, CLARITY_HZ, loudnessDb, preampDb } from "@/lib/audio/response";
import type { AutoProfile } from "@/lib/audio/autoeq";
import { AUTO_HZ, graphicAt } from "@/lib/audio/autoeq";
import { signatureShapes } from "@/lib/audio/signature";

export type EngineSnapshot = {
  bands: number[];
  freqs: number[];
  q: number;
  effects: Effects;
  power: boolean;
  volume: number;
  bypass: boolean;
  auto?: AutoProfile | null;
  loudPhon?: number | null;
  faders?: boolean;
  autoStrength?: number;
  signature?: string;
};

function expandCurve(ratio: number, gateDb: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const gate = 10 ** (gateDb / 20);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const mag = Math.abs(x);
    const y = mag < gate ? gate * (mag / Math.max(gate, 1e-8)) ** ratio : mag;
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

const PUNCH_BANDS = [
  { freq: 150, ratio: 4, gate: -18, post: 1 },
  { freq: 500, ratio: 2.2, gate: -24, post: 0.35 },
  { freq: 1600, ratio: 1.2, gate: -36, post: 0 },
];

export class PreviewEngine {
  private ctx: AudioContext | null = null;
  private input: GainNode | null = null;
  private trim: GainNode | null = null;
  private dry: GainNode | null = null;
  private wet: GainNode | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private bands: BiquadFilterNode[] = [];
  private chainFreqs: number[] = [];
  private chainQ = 0;
  private bass: BiquadFilterNode | null = null;
  private clarity: BiquadFilterNode | null = null;
  private autoDry: GainNode | null = null;
  private autoWet: GainNode | null = null;
  private autoPre: GainNode | null = null;
  private autoFilters: BiquadFilterNode[] = [];
  private autoExtra: BiquadFilterNode[] = [];
  private loudDry: GainNode | null = null;
  private loudWet: GainNode | null = null;
  private loudFilters: BiquadFilterNode[] = [];
  private punchBands: WaveShaperNode[] = [];
  private punchGain: GainNode[] = [];
  private makeup: GainNode | null = null;
  private side: GainNode | null = null;
  private send: GainNode | null = null;
  private feedbackL: GainNode | null = null;
  private feedbackR: GainNode | null = null;
  private media: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private demoBuffer: AudioBuffer | null = null;
  private demoNode: AudioBufferSourceNode | null = null;
  private toneNodes: OscillatorNode[] = [];
  private toneGain: GainNode | null = null;
  private current: AudioNode | null = null;
  private snapshot: EngineSnapshot | null = null;
  private building: Promise<void> | null = null;

  get analyserNode() {
    return this.analyser;
  }

  async ensure(): Promise<AudioContext> {
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.building = this.build(ctx);
    }
    await this.building;
    if (this.ctx.state !== "running") await this.ctx.resume();
    if (this.snapshot) this.push(this.snapshot);
    return this.ctx;
  }

  apply(snapshot: EngineSnapshot) {
    this.snapshot = snapshot;
    if (this.ctx && this.master) this.push(snapshot);
  }

  async playDemo(): Promise<void> {
    const ctx = await this.ensure();
    this.stopSources();
    if (!this.demoBuffer) this.demoBuffer = await renderDemoLoop();
    const node = ctx.createBufferSource();
    node.buffer = this.demoBuffer;
    node.loop = true;
    node.connect(this.input!);
    node.start();
    this.demoNode = node;
    this.current = node;
  }

  async playTone(): Promise<void> {
    const ctx = await this.ensure();
    this.stopSources();
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    const notes = [196, 247, 392];
    const nodes = notes.map((freq, index) => {
      const osc = ctx.createOscillator();
      osc.type = index === 0 ? "sawtooth" : "triangle";
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    gain.connect(this.input!);
    this.toneNodes = nodes;
    this.toneGain = gain;
    this.current = gain;
  }

  async playFile(file: File): Promise<void> {
    const ctx = await this.ensure();
    this.stopSources();
    if (!this.media) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "auto";
      this.media = audio;
      this.mediaSource = ctx.createMediaElementSource(audio);
    }
    const url = this.media.src;
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    this.media.src = URL.createObjectURL(file);
    this.mediaSource!.connect(this.input!);
    this.current = this.mediaSource;
    await this.media.play();
  }

  async playMic(): Promise<void> {
    const ctx = await this.ensure();
    this.stopSources();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    });
    const source = ctx.createMediaStreamSource(stream);
    source.connect(this.input!);
    this.micStream = stream;
    this.micSource = source;
    this.current = source;
  }

  pauseFile() {
    this.media?.pause();
  }

  async resumeFile() {
    await this.ensure();
    if (this.media && this.media.src) {
      this.stopMic();
      this.stopDemo();
      try {
        this.mediaSource?.disconnect();
      } catch {
        /* already disconnected */
      }
      this.mediaSource?.connect(this.input!);
      this.current = this.mediaSource;
      await this.media.play();
    }
  }

  stop() {
    this.stopSources();
  }

  private stopSources() {
    this.stopDemo();
    this.stopTone();
    this.stopMic();
    this.media?.pause();
    try {
      this.mediaSource?.disconnect();
    } catch {
      /* not connected */
    }
    this.current = null;
  }

  private stopTone() {
    for (const osc of this.toneNodes) {
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
      try {
        osc.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.toneNodes = [];
    try {
      this.toneGain?.disconnect();
    } catch {
      /* already disconnected */
    }
    this.toneGain = null;
  }

  private stopDemo() {
    try {
      this.demoNode?.stop();
    } catch {
      /* already stopped */
    }
    try {
      this.demoNode?.disconnect();
    } catch {
      /* already disconnected */
    }
    this.demoNode = null;
  }

  private stopMic() {
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    try {
      this.micSource?.disconnect();
    } catch {
      /* already disconnected */
    }
    this.micSource = null;
  }

  private async build(ctx: AudioContext) {
    const input = ctx.createGain();
    input.channelCount = 2;
    input.channelCountMode = "explicit";
    input.channelInterpretation = "speakers";

    const trim = ctx.createGain();
    trim.gain.value = 1;

    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const master = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.72;
    analyser.minDecibels = -92;
    analyser.maxDecibels = -8;

    const filters = BANDS.map((freq) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = freq;
      filter.Q.value = 1.4;
      filter.gain.value = 0;
      return filter;
    });
    filters.reduce((prev, next) => {
      prev.connect(next);
      return next;
    });
    input.connect(trim);
    trim.connect(filters[0]!);

    const bass = ctx.createBiquadFilter();
    bass.type = "lowshelf";
    bass.frequency.value = 80;
    bass.gain.value = 0;
    filters[filters.length - 1]!.connect(bass);

    const clarity = ctx.createBiquadFilter();
    clarity.type = "highshelf";
    clarity.frequency.value = CLARITY_HZ;
    clarity.Q.value = 1;
    clarity.gain.value = 0;
    bass.connect(clarity);

    const loudDry = ctx.createGain();
    const loudWet = ctx.createGain();
    loudDry.gain.value = 1;
    loudWet.gain.value = 0;
    const loudFreqs = [40, 100, 250, 1000, 4000, 10000];
    const loudFilters = loudFreqs.map((freq) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = freq;
      filter.Q.value = 0.9;
      filter.gain.value = 0;
      return filter;
    });
    clarity.connect(loudDry);
    clarity.connect(loudFilters[0]!);
    loudFilters.reduce((prev, next) => {
      prev.connect(next);
      return next;
    });
    loudFilters[loudFilters.length - 1]!.connect(loudWet);
    const loudSum = ctx.createGain();
    loudDry.connect(loudSum);
    loudWet.connect(loudSum);

    const autoDry = ctx.createGain();
    const autoWet = ctx.createGain();
    const autoPre = ctx.createGain();
    autoDry.gain.value = 1;
    autoWet.gain.value = 0;
    autoPre.gain.value = 1;
    const autoFilters = AUTO_HZ.map((freq) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = freq;
      filter.Q.value = 1.41;
      filter.gain.value = 0;
      return filter;
    });
    loudSum.connect(autoDry);
    autoFilters.reduce((prev, next) => {
      prev.connect(next);
      return next;
    });
    loudSum.connect(autoFilters[0]!);
    const autoExtra = Array.from({ length: 15 }, () => {
      const filter = ctx.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = 1000;
      filter.Q.value = 0.707;
      filter.gain.value = 0;
      return filter;
    });
    autoFilters[autoFilters.length - 1]!.connect(autoExtra[0]!);
    autoExtra.reduce((prev, next) => {
      prev.connect(next);
      return next;
    });
    autoExtra[autoExtra.length - 1]!.connect(autoPre);
    autoPre.connect(autoWet);
    const summer = ctx.createGain();
    autoDry.connect(summer);
    autoWet.connect(summer);

    const makeup = ctx.createGain();
    const punchBands: WaveShaperNode[] = [];
    const punchGain: GainNode[] = [];
    let source: AudioNode = summer;
    for (const stage of PUNCH_BANDS) {
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = stage.freq;
      low.Q.value = 0.707;
      const invert = ctx.createGain();
      invert.gain.value = -1;
      const shaper = ctx.createWaveShaper();
      shaper.curve = expandCurve(1, -90);
      const post = ctx.createGain();
      const rest = ctx.createGain();
      source.connect(low);
      low.connect(shaper);
      shaper.connect(post);
      post.connect(makeup);
      source.connect(rest);
      low.connect(invert);
      invert.connect(rest);
      source = rest;
      punchBands.push(shaper);
      punchGain.push(post);
    }
    source.connect(makeup);

    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    const mid = ctx.createGain();
    const sideSum = ctx.createGain();
    const side = ctx.createGain();
    const midL = ctx.createGain();
    const midR = ctx.createGain();
    const invR = ctx.createGain();
    midL.gain.value = 0.5;
    midR.gain.value = 0.5;
    invR.gain.value = -0.5;
    side.gain.value = 1;
    makeup.connect(splitter);
    splitter.connect(midL, 0);
    splitter.connect(midR, 1);
    midL.connect(mid);
    midR.connect(mid);
    const sideL = ctx.createGain();
    sideL.gain.value = 0.5;
    splitter.connect(sideL, 0);
    splitter.connect(invR, 1);
    sideL.connect(sideSum);
    invR.connect(sideSum);
    sideSum.connect(side);
    mid.connect(merger, 0, 0);
    mid.connect(merger, 0, 1);
    side.connect(merger, 0, 0);
    const sideNeg = ctx.createGain();
    sideNeg.gain.value = -1;
    side.connect(sideNeg);
    sideNeg.connect(merger, 0, 1);

    const delayL = ctx.createDelay(0.2);
    const delayR = ctx.createDelay(0.2);
    delayL.delayTime.value = 0.029;
    delayR.delayTime.value = 0.043;
    const fbFilterL = ctx.createBiquadFilter();
    const fbFilterR = ctx.createBiquadFilter();
    fbFilterL.type = "lowpass";
    fbFilterR.type = "lowpass";
    fbFilterL.frequency.value = 4200;
    fbFilterR.frequency.value = 4200;
    const feedbackL = ctx.createGain();
    const feedbackR = ctx.createGain();
    feedbackL.gain.value = 0;
    feedbackR.gain.value = 0;
    const send = ctx.createGain();
    send.gain.value = 0;
    const returnGain = ctx.createGain();
    returnGain.gain.value = 0.9;
    merger.connect(send);
    send.connect(delayL);
    send.connect(delayR);
    delayL.connect(fbFilterL);
    delayR.connect(fbFilterR);
    fbFilterL.connect(feedbackL);
    fbFilterR.connect(feedbackR);
    feedbackL.connect(delayR);
    feedbackR.connect(delayL);
    fbFilterL.connect(returnGain);
    fbFilterR.connect(returnGain);

    const mix = ctx.createGain();
    merger.connect(mix);
    returnGain.connect(mix);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.8;
    limiter.knee.value = 1;
    limiter.ratio.value = 18;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;
    mix.connect(limiter);
    limiter.connect(wet);

    input.connect(dry);
    dry.connect(master);
    wet.connect(master);
    master.connect(analyser);
    analyser.connect(ctx.destination);

    this.input = input;
    this.trim = trim;
    this.dry = dry;
    this.wet = wet;
    this.master = master;
    this.analyser = analyser;
    this.bands = filters;
    this.bass = bass;
    this.clarity = clarity;
    this.autoDry = autoDry;
    this.autoWet = autoWet;
    this.autoPre = autoPre;
    this.autoFilters = autoFilters;
    this.autoExtra = autoExtra;
    this.loudDry = loudDry;
    this.loudWet = loudWet;
    this.loudFilters = loudFilters;
    this.punchBands = punchBands;
    this.punchGain = punchGain;
    this.makeup = makeup;
    this.side = side;
    this.send = send;
    this.feedbackL = feedbackL;
    this.feedbackR = feedbackR;
  }

  private push(snapshot: EngineSnapshot) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.dry || !this.wet || !this.trim || !this.bass || !this.clarity || this.punchBands.length === 0 || !this.makeup || !this.side || !this.send || !this.feedbackL || !this.feedbackR || !this.autoDry || !this.autoWet || !this.autoPre) {
      return;
    }
    const now = ctx.currentTime;
    const tau = 0.02;
    const hear = snapshot.power && !snapshot.bypass;
    const faders = snapshot.faders !== false;
    this.ensureChain(snapshot.freqs, snapshot.q);
    snapshot.bands.forEach((gain, index) => {
      this.bands[index]?.gain.setTargetAtTime(faders ? gain : 0, now, tau);
    });
    for (let index = snapshot.bands.length; index < this.bands.length; index++) {
      this.bands[index]?.gain.setTargetAtTime(0, now, tau);
    }
    const bassDb = (snapshot.effects.bass / 100) * 10;
    this.bass.gain.setTargetAtTime(bassDb, now, tau);
    this.clarity.gain.setTargetAtTime((snapshot.effects.clarity / 100) * CLARITY_DB, now, tau);
    const strength = Math.max(0, Math.min(100, snapshot.autoStrength ?? 100));
    const cut = preampDb(
      snapshot.bands,
      snapshot.freqs,
      snapshot.q,
      snapshot.effects.bass,
      snapshot.effects.clarity,
      ctx.sampleRate,
      snapshot.effects.punch,
      hear ? snapshot.auto ?? null : null,
      hear ? snapshot.loudPhon ?? null : null,
      faders,
      strength,
      hear && snapshot.auto ? (snapshot.signature ?? "Reference") : null,
    );
    this.trim.gain.setTargetAtTime(10 ** (-cut / 20), now, tau);

    const active = Boolean(snapshot.auto) && hear;
    this.autoDry.gain.setTargetAtTime(active ? 0 : 1, now, tau);
    this.autoWet.gain.setTargetAtTime(active ? 1 : 0, now, tau);
    const profile = active ? snapshot.auto ?? null : null;
    const shaped = profile?.graphicHz && profile.graphicDb
      ? AUTO_HZ.map((freq) => graphicAt(freq, profile.graphicHz ?? [], profile.graphicDb ?? []))
      : profile?.gains ?? [];
    const usePacked = Boolean(profile) && !(profile?.filters && profile.filters.length > 0);
    const scale = strength / 100;
    this.autoPre.gain.setTargetAtTime(profile ? 10 ** ((profile.preamp * scale) / 20) : 1, now, tau);
    this.autoFilters.forEach((filter, index) => {
      filter.type = "peaking";
      filter.frequency.setTargetAtTime(AUTO_HZ[index] ?? 1000, now, tau);
      filter.Q.setTargetAtTime(1.41, now, tau);
      filter.gain.setTargetAtTime(usePacked ? (shaped[index] ?? 0) * scale : 0, now, tau);
    });
    const shapes = active ? signatureShapes(snapshot.signature) : [];
    this.autoExtra.forEach((filter, index) => {
      if (index >= 12) {
        const shape = shapes[index - 12];
        if (!shape) {
          filter.gain.setTargetAtTime(0, now, tau);
          return;
        }
        filter.type = shape.type === "ls" ? "lowshelf" : shape.type === "hs" ? "highshelf" : "peaking";
        filter.frequency.setTargetAtTime(shape.freq, now, tau);
        filter.Q.setTargetAtTime(shape.q || 0.707, now, tau);
        filter.gain.setTargetAtTime(shape.gain, now, tau);
        return;
      }
      const spec = profile?.filters?.[index];
      if (!spec) {
        filter.gain.setTargetAtTime(0, now, tau);
        return;
      }
      filter.type = spec.type === "ls" ? "lowshelf" : spec.type === "hs" ? "highshelf" : "peaking";
      filter.frequency.setTargetAtTime(spec.freq, now, tau);
      filter.Q.setTargetAtTime(spec.q || 0.707, now, tau);
      filter.gain.setTargetAtTime(spec.gain * scale, now, tau);
    });

    const loud = snapshot.loudPhon != null && hear;
    this.loudDry?.gain.setTargetAtTime(loud ? 0 : 1, now, tau);
    this.loudWet?.gain.setTargetAtTime(loud ? 1 : 0, now, tau);
    const loudFreqs = [40, 100, 250, 1000, 4000, 10000];
    this.loudFilters.forEach((filter, index) => {
      const freq = loudFreqs[index] ?? 1000;
      filter.gain.setTargetAtTime(loud && snapshot.loudPhon != null ? loudnessDb(freq, snapshot.loudPhon, 80) : 0, now, tau);
    });

    const punch = snapshot.effects.punch / 100;
    PUNCH_BANDS.forEach((stage, index) => {
      const ratio = 1 + (stage.ratio - 1) * punch;
      const gate = -90 + (stage.gate + 90) * punch;
      const shaper = this.punchBands[index];
      const post = this.punchGain[index];
      if (shaper) shaper.curve = expandCurve(ratio, gate);
      post?.gain.setTargetAtTime(10 ** ((stage.post * punch) / 20), now, tau);
    });

    this.side.gain.setTargetAtTime(1 + (snapshot.effects.width / 100) * 1.35, now, tau);

    const room = snapshot.effects.ambience / 100;
    this.send.gain.setTargetAtTime(room * 0.42, now, tau);
    const fb = room * 0.38;
    this.feedbackL.gain.setTargetAtTime(fb, now, tau);
    this.feedbackR.gain.setTargetAtTime(fb, now, tau);

    this.dry.gain.setTargetAtTime(hear ? 0 : 1, now, 0.012);
    this.wet.gain.setTargetAtTime(hear ? 1 : 0, now, 0.012);
    this.master.gain.setTargetAtTime(snapshot.volume / 100, now, tau);
  }

  private ensureChain(freqs: number[], q: number) {
    if (!this.ctx || !this.trim || !this.bass || freqs.length === 0) return;
    const same =
      this.chainQ === q &&
      this.chainFreqs.length === freqs.length &&
      this.chainFreqs.every((freq, index) => freq === freqs[index]);
    if (same) return;
    if (this.bands[0]) {
      try {
        this.trim.disconnect(this.bands[0]);
      } catch {
        /* not wired */
      }
      try {
        this.bands[this.bands.length - 1]?.disconnect(this.bass);
      } catch {
        /* not wired */
      }
      for (const filter of this.bands) filter.disconnect();
    }
    const filters = freqs.map((freq) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = freq;
      filter.Q.value = q;
      filter.gain.value = 0;
      return filter;
    });
    filters.reduce((prev, next) => {
      prev.connect(next);
      return next;
    });
    this.trim.connect(filters[0]!);
    filters[filters.length - 1]!.connect(this.bass);
    this.bands = filters;
    this.chainFreqs = freqs.slice();
    this.chainQ = q;
  }
}

let engine: PreviewEngine | null = null;

export function getEngine(): PreviewEngine {
  if (!engine) engine = new PreviewEngine();
  return engine;
}
