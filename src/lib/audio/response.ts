import type { AutoFilter, AutoProfile } from "@/lib/audio/autoeq";
import { AUTO_HZ, graphicAt } from "@/lib/audio/autoeq";
import { signatureDb, signatureShapes } from "@/lib/audio/signature";

type Coeffs = { b0: number; b1: number; b2: number; a1: number; a2: number };

function peaking(fs: number, f0: number, q: number, gainDb: number): Coeffs {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / fs;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * q);
  const b0 = 1 + alpha * A;
  const b1 = -2 * cos;
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a1 = -2 * cos;
  const a2 = 1 - alpha / A;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function shelfAlpha(sin: number, A: number, q: number): number {
  const slope = q > 0.05 ? q : 1;
  const inside = (A + 1 / A) * (1 / slope - 1) + 2;
  return (sin / 2) * Math.sqrt(Math.max(inside, 1e-6));
}

function lowshelf(fs: number, f0: number, gainDb: number, q = 1): Coeffs {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / fs;
  const cos = Math.cos(w0);
  const alpha = shelfAlpha(Math.sin(w0), A, q);
  const two = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 - (A - 1) * cos + two);
  const b1 = 2 * A * (A - 1 - (A + 1) * cos);
  const b2 = A * (A + 1 - (A - 1) * cos - two);
  const a0 = A + 1 + (A - 1) * cos + two;
  const a1 = -2 * (A - 1 + (A + 1) * cos);
  const a2 = A + 1 + (A - 1) * cos - two;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function highshelf(fs: number, f0: number, gainDb: number, q = 1): Coeffs {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / fs;
  const cos = Math.cos(w0);
  const alpha = shelfAlpha(Math.sin(w0), A, q);
  const two = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 + (A - 1) * cos + two);
  const b1 = -2 * A * (A - 1 + (A + 1) * cos);
  const b2 = A * (A + 1 + (A - 1) * cos - two);
  const a0 = A + 1 - (A - 1) * cos + two;
  const a1 = 2 * (A - 1 - (A + 1) * cos);
  const a2 = A + 1 - (A - 1) * cos - two;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

export const CLARITY_HZ = 8000;
export const CLARITY_DB = 4;

function magnitude(c: Coeffs, freq: number, fs: number): number {
  const w = (2 * Math.PI * freq) / fs;
  const z1r = Math.cos(w);
  const z1i = -Math.sin(w);
  const z2r = Math.cos(2 * w);
  const z2i = -Math.sin(2 * w);
  const numR = c.b0 + c.b1 * z1r + c.b2 * z2r;
  const numI = c.b1 * z1i + c.b2 * z2i;
  const denR = 1 + c.a1 * z1r + c.a2 * z2r;
  const denI = c.a1 * z1i + c.a2 * z2i;
  const den = Math.sqrt(denR * denR + denI * denI) || 1;
  return Math.sqrt(numR * numR + numI * numI) / den;
}

/** How far the level must drop so the loudest point of the curve stays at 0 dB. */
export function preampDb(
  bands: number[],
  centers: number[],
  q: number,
  bass: number,
  clarity = 0,
  fs = 48000,
  punch = 0,
  auto: AutoProfile | null = null,
  loudPhon: number | null = null,
  faders = true,
  strength = 100,
  tilt: string | null = null,
): number {
  const n = 128;
  const freqs = Array.from({ length: n }, (_, i) => 20 * (20000 / 20) ** (i / (n - 1)));
  if (auto?.filters) for (const filter of auto.filters) freqs.push(filter.freq);
  if (auto?.graphicHz) freqs.push(...auto.graphicHz);
  const post = Math.max(0, Math.min(100, punch)) / 100;
  let peak = 0;
  for (const db of responseDb(freqs, bands, centers, q, bass, clarity, fs, auto, loudPhon, faders, strength, tilt)) {
    if (db > peak) peak = db;
  }
  const impulse = impulsePeak(faders ? bands : bands.map(() => 0), centers, q, bass, clarity, fs, auto, strength, tilt);
  if (impulse > peak) peak = impulse;
  peak += post;
  if (peak > 0.2) peak += 1;
  return Math.max(0, peak);
}

export function responseDb(
  freqs: number[],
  bands: number[],
  centers: number[],
  q: number,
  bass: number,
  clarity = 0,
  fs = 48000,
  auto: AutoProfile | null = null,
  loudPhon: number | null = null,
  faders = true,
  strength = 100,
  tilt: string | null = null,
): number[] {
  const filters = centers.map((f0, i) => peaking(fs, f0, q, faders ? bands[i] ?? 0 : 0));
  const shelf = lowshelf(fs, 80, (bass / 100) * 10);
  const air = highshelf(fs, CLARITY_HZ, (clarity / 100) * CLARITY_DB);
  const { coeffs, gain } = autoChain(fs, auto);
  const scale = Math.max(0, Math.min(100, strength)) / 100;
  return freqs.map((freq) => {
    let mag = magnitude(shelf, freq, fs) * magnitude(air, freq, fs);
    for (const filter of filters) mag *= magnitude(filter, freq, fs);
    let autoDb = 0;
    if (auto) {
      let autoMag = gain;
      if (auto.graphicHz && auto.graphicDb) autoMag *= 10 ** (graphicAt(freq, auto.graphicHz, auto.graphicDb) / 20);
      else for (const filter of coeffs) autoMag *= magnitude(filter, freq, fs);
      autoDb = 20 * Math.log10(Math.max(autoMag, 1e-6)) * scale;
    }
    if (auto || tilt) autoDb += signatureDb(freq, tilt ?? "Reference");
    if (loudPhon != null) mag *= 10 ** (loudnessDb(freq, loudPhon, 80) / 20);
    return 20 * Math.log10(Math.max(mag, 1e-6)) + autoDb;
  });
}

const LOUD_HZ = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500];
const LOUD_AF = [0.532, 0.506, 0.48, 0.455, 0.432, 0.409, 0.387, 0.367, 0.349, 0.33, 0.315, 0.301, 0.288, 0.276, 0.267, 0.259, 0.253, 0.25, 0.246, 0.244, 0.243, 0.243, 0.243, 0.242, 0.242, 0.245, 0.254, 0.271, 0.301];
const LOUD_LU = [-31.6, -27.2, -23, -19.1, -15.9, -13, -10.3, -8.1, -6.2, -4.5, -3.1, -2, -1.1, -0.4, 0, 0.3, 0.5, 0, -2.7, -4.1, -1, 1.7, 2.5, 1.2, -2.1, -7.1, -11.2, -10.7, -3.1];
const LOUD_TF = [78.5, 68.7, 59.5, 51.1, 44, 37.5, 31.5, 26.5, 22.1, 17.9, 14.4, 11.4, 8.6, 6.2, 4.4, 3, 2.2, 2.4, 3.5, 1.7, -1.3, -4.2, -6, -5.4, -1.5, 6, 12.6, 13.9, 12.3];

/** ISO 226:2003 contour difference. Zero at 1 kHz. Positive is a boost. */
export function loudnessDb(freq: number, phon: number, refPhon: number): number {
  if (freq <= 0) return 0;
  const db = contour(freq, phon) - contour(freq, refPhon);
  return Math.max(-8, Math.min(12, db));
}

export function listeningPhon(volume: number, ref: number): number {
  const fraction = Math.min(100, Math.max(0, volume)) / 100;
  const refFrac = Math.max(0.2, Math.min(100, ref) / 100);
  return Math.min(90, Math.max(30, (80 * fraction) / refFrac));
}

function contour(freq: number, phon: number): number {
  const level = Math.min(90, Math.max(30, phon));
  const first = LOUD_HZ[0] ?? 20;
  const last = LOUD_HZ[LOUD_HZ.length - 1] ?? 12500;
  if (freq <= first) return spl(0, level) - level;
  if (freq >= last) return spl(LOUD_HZ.length - 1, level) - level;
  let i = 1;
  while (i < LOUD_HZ.length - 1 && (LOUD_HZ[i] ?? last) < freq) i++;
  const loHz = LOUD_HZ[i - 1] ?? first;
  const hiHz = LOUD_HZ[i] ?? last;
  const t = (Math.log(freq) - Math.log(loHz)) / (Math.log(hiHz) - Math.log(loHz));
  const lo = spl(i - 1, level) - level;
  const hi = spl(i, level) - level;
  return lo + (hi - lo) * t;
}

function spl(index: number, phon: number): number {
  const af = LOUD_AF[index] ?? 0.25;
  const lu = LOUD_LU[index] ?? 0;
  const tf = LOUD_TF[index] ?? 2.4;
  const afTerm = 4.47e-3 * (10 ** (0.025 * phon) - 1.15) + (0.4 * 10 ** ((tf + lu) / 10 - 9)) ** af;
  return (10 / af) * Math.log10(Math.max(afTerm, 1e-12)) - lu + 94;
}

function autoChain(fs: number, auto: AutoProfile | null): { coeffs: Coeffs[]; gain: number } {
  if (!auto) return { coeffs: [], gain: 1 };
  if (auto.graphicHz && auto.graphicDb) return { coeffs: [], gain: 10 ** (auto.preamp / 20) };
  if (auto.filters && auto.filters.length > 0) {
    return { coeffs: auto.filters.map((filter) => coeffFor(fs, filter)), gain: 10 ** (auto.preamp / 20) };
  }
  return {
    coeffs: AUTO_HZ.map((f0, index) => peaking(fs, f0, 1.41, auto.gains[index] ?? 0)),
    gain: 10 ** (auto.preamp / 20),
  };
}

function coeffFor(fs: number, filter: AutoFilter): Coeffs {
  if (filter.type === "ls") return lowshelf(fs, filter.freq, filter.gain, filter.q);
  if (filter.type === "hs") return highshelf(fs, filter.freq, filter.gain, filter.q);
  return peaking(fs, filter.freq, filter.q || 0.707, filter.gain);
}

function impulsePeak(
  bands: number[],
  centers: number[],
  q: number,
  bass: number,
  clarity: number,
  fs: number,
  auto: AutoProfile | null,
  strength = 100,
  tilt: string | null = null,
): number {
  const coeffs = centers.map((f0, index) => peaking(fs, f0, q, bands[index] ?? 0));
  coeffs.unshift(highshelf(fs, CLARITY_HZ, (clarity / 100) * CLARITY_DB));
  coeffs.unshift(lowshelf(fs, 80, (bass / 100) * 10));
  const scale = Math.max(0, Math.min(100, strength)) / 100;
  let extraGain = 1;
  const extra: Coeffs[] = [];
  if (auto && scale > 0 && !auto.graphicHz) {
    const chain = autoChain(fs, scaleProfile(auto, scale));
    extra.push(...chain.coeffs);
    extraGain = chain.gain;
  } else if (auto && scale > 0 && auto.graphicHz) {
    extraGain = 10 ** ((auto.preamp * scale) / 20);
  }
  if (auto || tilt) {
    for (const shape of signatureShapes(tilt ?? "Reference")) {
      extra.push(
        shape.type === "ls"
          ? lowshelf(fs, shape.freq, shape.gain, shape.q)
          : shape.type === "hs"
            ? highshelf(fs, shape.freq, shape.gain, shape.q)
            : peaking(fs, shape.freq, shape.q, shape.gain),
      );
    }
  }
  const chain = [...coeffs, ...extra];
  const active =
    chain.some((filter) => Math.abs(filter.b0 - 1) > 0.0001 || Math.abs(filter.b1) > 0.0001) ||
    Math.abs(extraGain - 1) > 0.001;
  if (!active) return 0;
  const state = chain.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
  let peak = 0;
  for (let n = 0; n < 8192; n++) {
    let x = n === 0 ? extraGain : 0;
    for (let i = 0; i < chain.length; i++) {
      const c = chain[i];
      const s = state[i];
      if (!c || !s) continue;
      const y = c.b0 * x + c.b1 * s.x1 + c.b2 * s.x2 - c.a1 * s.y1 - c.a2 * s.y2;
      s.x2 = s.x1;
      s.x1 = x;
      s.y2 = s.y1;
      s.y1 = y;
      x = y;
    }
    const abs = Math.abs(x);
    if (abs > peak) peak = abs;
  }
  return 20 * Math.log10(Math.max(peak, 1e-6));
}

function scaleProfile(auto: AutoProfile, scale: number): AutoProfile {
  return {
    ...auto,
    preamp: auto.preamp * scale,
    gains: auto.gains.map((gain) => gain * scale),
    filters: auto.filters?.map((filter) => ({ ...filter, gain: filter.gain * scale })),
  };
}
