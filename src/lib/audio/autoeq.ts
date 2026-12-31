export type AutoFilter = {
  type: "pk" | "ls" | "hs";
  freq: number;
  gain: number;
  q: number;
};

export type AutoProfile = {
  name: string;
  preamp: number;
  gains: number[];
  filters?: AutoFilter[];
  graphicHz?: number[];
  graphicDb?: number[];
  source?: string;
};

const AUTO_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export { AUTO_HZ };

let list: AutoProfile[] | null = null;
let custom: AutoProfile[] = [];
let loading: Promise<AutoProfile[]> | null = null;
let byName = new Map<string, AutoProfile>();
const CUSTOM_KEY = "soundnote-auto-import";

function readCustom(): AutoProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    const parsed = raw ? (JSON.parse(raw) as AutoProfile[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadAutoEq(): Promise<AutoProfile[]> {
  if (list) return Promise.resolve(list);
  if (loading) return loading;
  loading = fetch("/autoeq.bin")
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("missing"))))
    .then((buffer) => {
      custom = readCustom();
      list = [...custom, ...decode(buffer).filter((entry) => !custom.some((item) => item.name === entry.name))];
      reindex();
      return list;
    })
    .catch(() => {
      list = [];
      return list;
    });
  return loading;
}

export function searchAuto(query: string, limit = 40, filter = "All"): AutoProfile[] {
  const needle = query.trim().toLowerCase();
  const gate = filter || "All";
  const typed = needle.length >= 2;
  const gated = gate !== "All";
  if (!typed && !gated) return [];
  const pool = [...(custom.length ? custom : readCustom()), ...(list ?? [])];
  const hits: { entry: AutoProfile; rank: number }[] = [];
  const seen = new Set<string>();
  for (const entry of pool) {
    if (seen.has(entry.name) || !allows(entry, gate)) continue;
    seen.add(entry.name);
    const rank = rankOf(entry.name.toLowerCase(), needle);
    if (rank < 0) continue;
    hits.push({ entry, rank });
  }
  hits.sort((a, b) => a.rank - b.rank || a.entry.name.localeCompare(b.entry.name));
  return hits.slice(0, limit).map((hit) => hit.entry);
}

function rankOf(lower: string, needle: string): number {
  if (!needle) return 3;
  if (lower.startsWith(needle)) return 0;
  const at = lower.indexOf(needle);
  if (at < 0) return -1;
  if (at > 0 && (lower[at - 1] === " " || lower[at - 1] === "(")) return 1;
  return 2;
}

function allows(entry: AutoProfile, gate: string): boolean {
  if (gate === "All") return true;
  const lower = entry.name.toLowerCase();
  if (gate === "Harman") return lower.includes("harman");
  if (gate === "Diffuse") return lower.includes("diffuse");
  if ((entry.source ?? "").toLowerCase() === gate.toLowerCase()) return true;
  return lower.includes(` · ${gate.toLowerCase()}`);
}

export function findAuto(name: string): AutoProfile | null {
  if (!name) return null;
  const indexed = byName.get(name);
  if (indexed) return indexed;
  if (byName.size > 0) return null;
  const mine = (custom.length ? custom : readCustom()).find((entry) => entry.name === name);
  if (mine) return mine;
  return list?.find((entry) => entry.name === name) ?? null;
}

export function rememberAuto(profile: AutoProfile): void {
  custom = [profile, ...readCustom().filter((entry) => entry.name !== profile.name)].slice(0, 24);
  if (typeof window !== "undefined") window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom));
  if (list) list = [profile, ...list.filter((entry) => entry.name !== profile.name)];
  reindex();
}

function reindex() {
  const map = new Map<string, AutoProfile>();
  for (const entry of list ?? []) map.set(entry.name, entry);
  for (const entry of custom) map.set(entry.name, entry);
  byName = map;
}

export function graphicAt(freq: number, hz: number[], db: number[]): number {
  if (!hz.length || !db.length) return 0;
  const n = Math.min(hz.length, db.length);
  const first = hz[0] ?? freq;
  const last = hz[n - 1] ?? freq;
  if (freq <= first) return db[0] ?? 0;
  if (freq >= last) return db[n - 1] ?? 0;
  const logF = Math.log(Math.max(freq, 1));
  for (let i = 1; i < n; i++) {
    const hi = hz[i] ?? last;
    if (freq > hi) continue;
    const lo = hz[i - 1] ?? first;
    const a = Math.log(Math.max(lo, 1));
    const b = Math.log(Math.max(hi, 1));
    const t = b <= a ? 0 : (logF - a) / (b - a);
    return (db[i - 1] ?? 0) + ((db[i] ?? 0) - (db[i - 1] ?? 0)) * t;
  }
  return db[n - 1] ?? 0;
}

export function parseAutoText(name: string, text: string): AutoProfile | null {
  const title = (name.trim() || "Imported").slice(0, 80);
  let preamp = 0;
  const filters: AutoFilter[] = [];
  const graphicHz: number[] = [];
  const graphicDb: number[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const lower = line.toLowerCase();
    if (lower.startsWith("preamp")) {
      const value = firstNumber(line);
      if (value != null) preamp = value;
      continue;
    }
    const graphic = lower.indexOf("graphiceq:");
    if (graphic >= 0) {
      for (const pair of line.slice(graphic + "graphiceq:".length).split(";")) {
        const parts = pair.trim().split(/\s+/);
        const freq = Number(parts[0]);
        const gain = Number(parts[1]);
        if (Number.isFinite(freq) && freq > 0 && Number.isFinite(gain) && graphicHz.length < 4000) {
          graphicHz.push(freq);
          graphicDb.push(gain);
        }
      }
      continue;
    }
    if (lower.startsWith("filter") && lower.includes(" on ") && filters.length < 20) {
      const filter = readFilter(lower, line);
      if (filter) filters.push(filter);
    }
  }
  if (graphicHz.length > 0) {
    const thinned = thin(graphicHz, graphicDb, 128);
    return { name: title, preamp, gains: [], graphicHz: thinned.hz, graphicDb: thinned.db };
  }
  if (filters.length > 0) return { name: title, preamp, gains: [], filters };
  return null;
}

function readFilter(lower: string, line: string): AutoFilter | null {
  let type: AutoFilter["type"] = "pk";
  if (lower.includes(" lsc ") || lower.includes(" ls ")) type = "ls";
  else if (lower.includes(" hsc ") || lower.includes(" hs ")) type = "hs";
  else if (!lower.includes(" pk ") && !lower.includes(" peaking")) return null;
  const freq = after(lower, line, "fc");
  const gain = after(lower, line, "gain");
  const q = after(lower, line, "q");
  if (freq == null || gain == null || freq <= 0) return null;
  return { type, freq, gain, q: q && q > 0 ? q : 0.707 };
}

function after(lower: string, line: string, key: string): number | null {
  const at = lower.indexOf(` ${key}`);
  if (at < 0) return null;
  return firstNumber(line.slice(at + key.length + 1));
}

function firstNumber(text: string): number | null {
  const match = text.match(/[-+]?\d+(?:\.\d+)?/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : null;
}

function thin(hz: number[], db: number[], cap: number): { hz: number[]; db: number[] } {
  if (hz.length <= cap) return { hz, db };
  const nextHz: number[] = [];
  const nextDb: number[] = [];
  for (let i = 0; i < cap; i++) {
    const index = Math.round((i * (hz.length - 1)) / (cap - 1));
    nextHz.push(hz[index] ?? 0);
    nextDb.push(db[index] ?? 0);
  }
  return { hz: nextHz, db: nextDb };
}

function decode(buffer: ArrayBuffer): AutoProfile[] {
  const view = new DataView(buffer);
  if (view.byteLength < 6) return [];
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const count = view.getUint16(4, false);
  const bytes = new Uint8Array(buffer);
  const out: AutoProfile[] = [];
  let offset = 6;
  const text = new TextDecoder();
  if (magic === "SNQ2") {
    for (let i = 0; i < count; i++) {
      if (offset >= view.byteLength) break;
      const length = bytes[offset] ?? 0;
      offset += 1;
      const name = text.decode(bytes.subarray(offset, offset + length));
      offset += length;
      const sourceLength = bytes[offset] ?? 0;
      offset += 1;
      const source = text.decode(bytes.subarray(offset, offset + sourceLength));
      offset += sourceLength;
      const preamp = view.getInt16(offset, false) / 10;
      offset += 2;
      const kind = bytes[offset] ?? 0;
      offset += 1;
      if (kind === 1) {
        const n = bytes[offset] ?? 0;
        offset += 1;
        const filters: AutoFilter[] = [];
        for (let f = 0; f < n; f++) {
          const filterKind = bytes[offset] ?? 0;
          offset += 1;
          const freq = view.getUint16(offset, false);
          offset += 2;
          const gain = view.getInt16(offset, false) / 10;
          offset += 2;
          const q = view.getUint16(offset, false) / 100;
          offset += 2;
          filters.push({ type: filterKind === 1 ? "ls" : filterKind === 2 ? "hs" : "pk", freq, gain, q });
        }
        out.push({ name, preamp, gains: [], filters, source });
      } else {
        const gains: number[] = [];
        for (let band = 0; band < 10; band++) {
          gains.push(view.getInt16(offset, false) / 10);
          offset += 2;
        }
        out.push({ name, preamp, gains, source });
      }
    }
    return out;
  }
  if (magic !== "SNQE") return [];
  for (let i = 0; i < count; i++) {
    if (offset + 23 > view.byteLength) break;
    const length = bytes[offset] ?? 0;
    offset += 1;
    const name = text.decode(bytes.subarray(offset, offset + length));
    offset += length;
    const preamp = view.getInt16(offset, false) / 10;
    offset += 2;
    const gains: number[] = [];
    for (let band = 0; band < 10; band++) {
      gains.push(view.getInt16(offset, false) / 10);
      offset += 2;
    }
    out.push({ name, preamp, gains });
  }
  return out;
}
