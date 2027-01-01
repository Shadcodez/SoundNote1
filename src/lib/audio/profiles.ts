export const BANDS_10 = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

/** ISO 1/3-octave centers, 20 Hz through 20 kHz. */
export const BANDS_31 = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
] as const;

export const BANDS = BANDS_10;

export type BandCount = 10 | 31;

export type Effects = {
  clarity: number;
  ambience: number;
  punch: number;
  width: number;
  bass: number;
};

export type Profile = {
  id: string;
  name: string;
  bands: number[];
  /** Grid the preset was authored on. Builtins are 10. */
  bandCount?: BandCount;
  effects: Effects;
  builtin?: boolean;
  autoOn?: boolean;
  autoName?: string;
  autoStrength?: number;
  signature?: string;
  autoStack?: boolean;
  fine?: boolean;
  loudOn?: boolean;
  loudRef?: number;
};

export const ZERO_EFFECTS: Effects = {
  clarity: 0,
  ambience: 0,
  punch: 0,
  width: 0,
  bass: 0,
};

function bands(values: number[]): number[] {
  return values.slice(0, 10);
}

export const BUILTIN_PRESETS: Profile[] = [
  {
    id: "flat",
    name: "Flat",
    builtin: true,
    bands: bands([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    effects: { ...ZERO_EFFECTS },
  },
  {
    id: "music",
    name: "Music",
    builtin: true,
    bands: bands([2, 3, 1.5, 0, -1, 1, 2, 2.5, 2, 1]),
    effects: { clarity: 42, ambience: 16, punch: 30, width: 24, bass: 34 },
  },
  {
    id: "cinema",
    name: "Cinema",
    builtin: true,
    bands: bands([3.5, 4, 2, 0, -1.5, 1, 2, 1.5, 2, 1]),
    effects: { clarity: 36, ambience: 52, punch: 42, width: 64, bass: 46 },
  },
  {
    id: "game",
    name: "Game",
    builtin: true,
    bands: bands([1, 2, 0.5, -1, 0, 2.5, 4, 3, 2, 1]),
    effects: { clarity: 50, ambience: 10, punch: 48, width: 58, bass: 18 },
  },
  {
    id: "voice",
    name: "Voice",
    builtin: true,
    bands: bands([-3, -3.5, -1, 0.5, 2.5, 4, 4.5, 2.5, 0.5, -1]),
    effects: { clarity: 58, ambience: 4, punch: 20, width: 6, bass: 6 },
  },
  {
    id: "night",
    name: "Night",
    builtin: true,
    bands: bands([-4, -2, -0.5, 0, 1, 1.5, 0.5, -2, -4, -6]),
    effects: { clarity: 18, ambience: 8, punch: 12, width: 10, bass: 4 },
  },
  {
    id: "low",
    name: "Low End",
    builtin: true,
    bands: bands([6, 5, 3.5, 1.5, 0, 0, 0.5, 0.5, 0, 0]),
    effects: { clarity: 12, ambience: 8, punch: 28, width: 12, bass: 72 },
  },
  {
    id: "focus",
    name: "Focus",
    builtin: true,
    bands: bands([ -2, -1, 0, 1, 2, 3, 2.5, 1, 0, -1 ]),
    effects: { clarity: 46, ambience: 0, punch: 16, width: 0, bass: 8 },
  },
  {
    id: "rock",
    name: "Rock",
    builtin: true,
    bands: bands([3, 2.5, 1, 0, -0.5, 1, 2.5, 3, 2, 1.5]),
    effects: { clarity: 40, ambience: 12, punch: 46, width: 28, bass: 40 },
  },
  {
    id: "metal",
    name: "Metal",
    builtin: true,
    bands: bands([4, 3, 0.5, -1, -1.5, 0.5, 3, 4.5, 3.5, 2]),
    effects: { clarity: 48, ambience: 8, punch: 62, width: 22, bass: 48 },
  },
  {
    id: "screamo",
    name: "Screamo",
    builtin: true,
    bands: bands([2, 1, -1, -2, 1, 3.5, 5, 4, 2.5, 1]),
    effects: { clarity: 62, ambience: 6, punch: 40, width: 18, bass: 22 },
  },
  {
    id: "seventies",
    name: "70s",
    builtin: true,
    bands: bands([3.5, 2.5, 1, 0.5, 0, 0.5, 1, 0.5, -1, -2]),
    effects: { clarity: 22, ambience: 28, punch: 24, width: 20, bass: 36 },
  },
  {
    id: "eighties",
    name: "80s",
    builtin: true,
    bands: bands([2, 1, 0, 1.5, 2, 1, 2.5, 3.5, 3, 2]),
    effects: { clarity: 36, ambience: 34, punch: 38, width: 48, bass: 28 },
  },
  {
    id: "nineties",
    name: "90s",
    builtin: true,
    bands: bands([4, 3, 1.5, 0, -1, 0.5, 1.5, 2, 1.5, 0.5]),
    effects: { clarity: 28, ambience: 14, punch: 44, width: 18, bass: 52 },
  },
  {
    id: "kpop",
    name: "K-Pop",
    builtin: true,
    bands: bands([2.5, 2, 0.5, 0, 1, 2.5, 3.5, 4, 3.5, 2.5]),
    effects: { clarity: 58, ambience: 18, punch: 36, width: 42, bass: 30 },
  },
  {
    id: "hiphop",
    name: "Hip-Hop",
    builtin: true,
    bands: bands([6, 5, 2.5, 0.5, -1, 0, 1, 1.5, 1, 0]),
    effects: { clarity: 18, ambience: 10, punch: 40, width: 22, bass: 70 },
  },
  {
    id: "rnb",
    name: "R&B",
    builtin: true,
    bands: bands([3, 2.5, 1.5, 0.5, 0, 1.5, 2, 1.5, 1, 0.5]),
    effects: { clarity: 32, ambience: 22, punch: 28, width: 30, bass: 44 },
  },
  {
    id: "country",
    name: "Country",
    builtin: true,
    bands: bands([1.5, 1, 0.5, 1, 2, 2.5, 2, 1.5, 1, 0]),
    effects: { clarity: 40, ambience: 16, punch: 22, width: 14, bass: 20 },
  },
  {
    id: "instrumental",
    name: "Instrumental",
    builtin: true,
    bands: bands([0.5, 1, 1.5, 0.5, 0, 1, 2, 2.5, 2, 1.5]),
    effects: { clarity: 34, ambience: 30, punch: 18, width: 36, bass: 16 },
  },
  {
    id: "jazz",
    name: "Jazz",
    builtin: true,
    bands: bands([1, 0.5, 0, 1, 1.5, 1, 0.5, 1.5, 2, 1]),
    effects: { clarity: 24, ambience: 36, punch: 14, width: 28, bass: 18 },
  },
  {
    id: "classical",
    name: "Classical",
    builtin: true,
    bands: bands([0, 0, 0.5, 1, 1.5, 1, 0.5, 1.5, 2.5, 2]),
    effects: { clarity: 20, ambience: 42, punch: 8, width: 34, bass: 8 },
  },
  {
    id: "electronic",
    name: "Electronic",
    builtin: true,
    bands: bands([5, 4, 2, 0, -1, 0.5, 2, 3.5, 4, 3]),
    effects: { clarity: 30, ambience: 24, punch: 50, width: 56, bass: 58 },
  },
  {
    id: "acoustic",
    name: "Acoustic",
    builtin: true,
    bands: bands([-1, -0.5, 0.5, 1.5, 2, 2.5, 2, 1.5, 1, 0]),
    effects: { clarity: 36, ambience: 20, punch: 12, width: 16, bass: 10 },
  },
  {
    id: "latin",
    name: "Latin",
    builtin: true,
    bands: bands([3, 2, 1, 0, 0.5, 2, 3, 2.5, 2, 1]),
    effects: { clarity: 34, ambience: 18, punch: 48, width: 32, bass: 38 },
  },
  {
    id: "podcast",
    name: "Podcast",
    builtin: true,
    bands: bands([-4, -3, -1, 1, 3, 4, 3.5, 1.5, 0, -2]),
    effects: { clarity: 54, ambience: 2, punch: 16, width: 0, bass: 4 },
  },
  {
    id: "warmth",
    name: "Warmth",
    builtin: true,
    bands: bands([2.5, 2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -2]),
    effects: { clarity: 16, ambience: 24, punch: 14, width: 12, bass: 30 },
  },
  {
    id: "treble",
    name: "Treble Boost",
    builtin: true,
    bands: bands([-3, -2, -1, 0, 0.5, 1.5, 3, 4.5, 5.5, 4.5]),
    effects: { clarity: 62, ambience: 6, punch: 16, width: 18, bass: 0 },
  },
];

export function formatHz(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000;
    const text = Number.isInteger(k) ? String(k) : String(Math.round(k * 100) / 100);
    return `${text}k`;
  }
  return Number.isInteger(hz) ? String(hz) : String(hz);
}

export function formatDb(value: number): string {
  const rounded = Math.round(value * 2) / 2;
  if (rounded === 0) return "0";
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded > 0 ? `+${text}` : text;
}

export function clampGain(value: number): number {
  return Math.min(12, Math.max(-12, Math.round(value * 2) / 2));
}

export function clampEffect(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function freqsFor(count: BandCount): number[] {
  return count === 31 ? [...BANDS_31] : [...BANDS_10];
}

export function qFor(count: BandCount): number {
  return count === 31 ? 4.32 : 1.4;
}

/** Log-frequency interpolation so a 10-band curve and a 31-band curve share a shape. */
export function resampleGains(srcFreqs: number[], srcGains: number[], dstFreqs: number[]): number[] {
  const logs = srcFreqs.map((freq) => Math.log(freq));
  return dstFreqs.map((freq) => {
    const x = Math.log(freq);
    if (x <= logs[0]!) return clampGain(srcGains[0] ?? 0);
    const last = logs.length - 1;
    if (x >= logs[last]!) return clampGain(srcGains[last] ?? 0);
    let i = 1;
    while (i < last && logs[i]! < x) i += 1;
    const span = logs[i]! - logs[i - 1]!;
    const t = span === 0 ? 0 : (x - logs[i - 1]!) / span;
    const gain = (srcGains[i - 1] ?? 0) * (1 - t) + (srcGains[i] ?? 0) * t;
    return clampGain(gain);
  });
}

export function fitBands(preset: Profile, count: BandCount): number[] {
  const srcCount: BandCount = preset.bandCount === 31 ? 31 : 10;
  return resampleGains(freqsFor(srcCount), preset.bands, freqsFor(count));
}
