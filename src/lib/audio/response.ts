import type { AutoFilter, AutoProfile } from "@/lib/audio/autoeq";
import { AUTO_HZ, graphicAt } from "@/lib/audio/autoeq";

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

function lowshelf(fs: number, f0: number, gainDb: number): Coeffs {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / fs;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * 0.707);
  const two = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 - (A - 1) * cos + two);
  const b1 = 2 * A * (A - 1 - (A + 1) * cos);
  const b2 = A * (A + 1 - (A - 1) * cos - two);
  const a0 = A + 1 + (A - 1) * cos + two;
  const a1 = -2 * (A - 1 + (A + 1) * cos);
  const a2 = A + 1 + (A - 1) * cos - two;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function highshelf(fs: number, f0: number, gainDb: number): Coeffs {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / fs;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * 0.707);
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
): number {
  const n = 128;
  const freqs = Array.from({ length: n }, (_, i) => 20 * (20000 / 20) ** (i / (n - 1)));
  const post = Math.max(0, Math.min(100, punch)) / 100;
  let peak = 0;
  for (const db of responseDb(freqs, bands, centers, q, bass, clarity, fs, auto)) {
    if (db > peak) peak = db;
  }
  const impulse = impulsePeak(bands, centers, q, bass, clarity, fs, auto);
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
): number[] {
  const filters = centers.map((f0, i) => peaking(fs, f0, q, bands[i] ?? 0));
  const shelf = lowshelf(fs, 80, (bass / 100) * 10);
  const air = highshelf(fs, CLARITY_HZ, (clarity / 100) * CLARITY_DB);
  const { coeffs, gain } = autoChain(fs, auto);
  return freqs.map((freq) => {
    let mag = magnitude(shelf, freq, fs) * magnitude(air, freq, fs) * gain;
    for (const filter of filters) mag *= magnitude(filter, freq, fs);
    if (auto?.graphicHz && auto.graphicDb) {
      mag *= 10 ** (graphicAt(freq, auto.graphicHz, auto.graphicDb) / 20);
    } else {
      for (const filter of coeffs) mag *= magnitude(filter, freq, fs);
    }
    return 20 * Math.log10(Math.max(mag, 1e-6));
  });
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
  if (filter.type === "ls") return lowshelf(fs, filter.freq, filter.gain);
  if (filter.type === "hs") return highshelf(fs, filter.freq, filter.gain);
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
): number {
  const coeffs = centers.map((f0, index) => peaking(fs, f0, q, bands[index] ?? 0));
  coeffs.unshift(highshelf(fs, CLARITY_HZ, (clarity / 100) * CLARITY_DB));
  coeffs.unshift(lowshelf(fs, 80, (bass / 100) * 10));
  const extra = autoChain(fs, auto);
  const chain = [...coeffs, ...extra.coeffs];
  const active = chain.some((filter) => Math.abs(filter.b0 - 1) > 0.0001 || Math.abs(filter.b1) > 0.0001) || Math.abs(extra.gain - 1) > 0.001;
  if (!active) return 0;
  const state = chain.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
  let peak = 0;
  for (let n = 0; n < 8192; n++) {
    let x = n === 0 ? extra.gain : 0;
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
