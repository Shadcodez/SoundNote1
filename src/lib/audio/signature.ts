export const SIGNATURES = ["Reference", "Balanced", "Warm", "Vocal", "Detailed", "Deep Bass", "Smooth"] as const;

export type SignatureName = (typeof SIGNATURES)[number];

type Shape = { type: "pk" | "ls" | "hs"; freq: number; gain: number; q: number };

const SHAPES: Record<Exclude<SignatureName, "Reference">, Shape[]> = {
  Balanced: [
    { type: "ls", freq: 90, gain: 1, q: 1 },
    { type: "pk", freq: 6000, gain: -0.5, q: 0.7 },
  ],
  Warm: [
    { type: "ls", freq: 120, gain: 2, q: 1 },
    { type: "pk", freq: 300, gain: 0.5, q: 0.7 },
    { type: "hs", freq: 6000, gain: -1, q: 1 },
  ],
  Vocal: [
    { type: "pk", freq: 250, gain: -0.75, q: 0.7 },
    { type: "pk", freq: 1800, gain: 1.25, q: 0.7 },
    { type: "pk", freq: 3000, gain: 0.5, q: 0.7 },
  ],
  Detailed: [
    { type: "pk", freq: 3000, gain: 0.75, q: 0.7 },
    { type: "hs", freq: 8000, gain: 1, q: 1 },
  ],
  "Deep Bass": [
    { type: "ls", freq: 70, gain: 3, q: 1 },
    { type: "pk", freq: 200, gain: -0.5, q: 0.7 },
  ],
  Smooth: [
    { type: "pk", freq: 3200, gain: -1, q: 0.7 },
    { type: "pk", freq: 6500, gain: -1.5, q: 0.7 },
    { type: "hs", freq: 10000, gain: -0.5, q: 1 },
  ],
};

export function signatureName(value: string | null | undefined): SignatureName {
  const found = SIGNATURES.find((name) => name.toLowerCase() === (value ?? "").toLowerCase());
  return found ?? "Reference";
}

export function signatureShapes(name: string | null | undefined): Shape[] {
  const id = signatureName(name);
  if (id === "Reference") return [];
  return SHAPES[id];
}

function shelfDb(freq: number, f0: number, gainDb: number, q: number, high: boolean): number {
  if (Math.abs(gainDb) < 0.02 || freq <= 0 || f0 <= 0) return 0;
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / 48000;
  const cos = Math.cos(w0);
  const slope = q > 0.05 ? q : 1;
  const inside = (A + 1 / A) * (1 / slope - 1) + 2;
  const alpha = (Math.sin(w0) / 2) * Math.sqrt(Math.max(inside, 1e-6));
  const two = 2 * Math.sqrt(A) * alpha;
  const b0 = high ? A * (A + 1 + (A - 1) * cos + two) : A * (A + 1 - (A - 1) * cos + two);
  const b1 = high ? -2 * A * (A - 1 + (A + 1) * cos) : 2 * A * (A - 1 - (A + 1) * cos);
  const b2 = high ? A * (A + 1 + (A - 1) * cos - two) : A * (A + 1 - (A - 1) * cos - two);
  const a0 = high ? A + 1 - (A - 1) * cos + two : A + 1 + (A - 1) * cos + two;
  const a1 = high ? 2 * (A - 1 - (A + 1) * cos) : -2 * (A - 1 + (A + 1) * cos);
  const a2 = high ? A + 1 - (A - 1) * cos - two : A + 1 + (A - 1) * cos - two;
  const w = (2 * Math.PI * freq) / 48000;
  const z1r = Math.cos(w);
  const z1i = -Math.sin(w);
  const z2r = Math.cos(2 * w);
  const z2i = -Math.sin(2 * w);
  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;
  const num = Math.hypot(nb0 + nb1 * z1r + nb2 * z2r, nb1 * z1i + nb2 * z2i);
  const den = Math.hypot(1 + na1 * z1r + na2 * z2r, na1 * z1i + na2 * z2i) || 1;
  return 20 * Math.log10(num / den);
}

function peakDb(freq: number, f0: number, q: number, gainDb: number): number {
  if (Math.abs(gainDb) < 0.02 || freq <= 0 || f0 <= 0 || q <= 0) return 0;
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / 48000;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const b0 = 1 + alpha * A;
  const b1 = -2 * cos;
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a2 = 1 - alpha / A;
  const w = (2 * Math.PI * freq) / 48000;
  const z1r = Math.cos(w);
  const z1i = -Math.sin(w);
  const z2r = Math.cos(2 * w);
  const z2i = -Math.sin(2 * w);
  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = b1 / a0;
  const na2 = a2 / a0;
  const num = Math.hypot(nb0 + nb1 * z1r + nb2 * z2r, nb1 * z1i + nb2 * z2i);
  const den = Math.hypot(1 + na1 * z1r + na2 * z2r, na1 * z1i + na2 * z2i) || 1;
  return 20 * Math.log10(num / den);
}

/** Added tilt, in dB. Reference is zero. This is not part of the stored headphone profile. */
export function signatureDb(freq: number, name: string | null | undefined): number {
  let db = 0;
  for (const shape of signatureShapes(name)) {
    db += shape.type === "pk"
      ? peakDb(freq, shape.freq, shape.q, shape.gain)
      : shelfDb(freq, shape.freq, shape.gain, shape.q, shape.type === "hs");
  }
  return db;
}
