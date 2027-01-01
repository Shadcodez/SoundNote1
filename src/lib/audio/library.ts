import { BUILTIN_PRESETS, type Profile } from "./profiles.ts";

const BUILTIN = new Set(BUILTIN_PRESETS.map((preset) => preset.id));
export const PROFILE_LIMIT = 40;

/** A file the other phone can open. It never replaces the profiles already saved there. */
export function profilesDocument(profiles: Profile[]): string {
  return JSON.stringify(
    {
      soundnote: 1,
      profiles: profiles.filter((preset) => !preset.builtin && !BUILTIN.has(preset.id)).map(slim),
    },
    null,
    2,
  );
}

export function parseProfiles(text: string): Profile[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { profiles?: unknown }).profiles)
      ? (data as { profiles: unknown[] }).profiles
      : null;
  if (!list) return null;
  const out: Profile[] = [];
  for (const item of list) {
    const parsed = one(item);
    if (parsed) out.push(parsed);
  }
  return out;
}

/** Keep every current profile. Add incoming ones whose id is new. */
export function mergeProfiles(current: Profile[], incoming: Profile[], limit = PROFILE_LIMIT): Profile[] {
  const ids = new Set(current.map((preset) => preset.id));
  const next = current.slice();
  for (const item of incoming) {
    if (next.length >= limit) break;
    if (!item.id || ids.has(item.id) || BUILTIN.has(item.id)) continue;
    ids.add(item.id);
    next.push(item);
  }
  return next;
}

function slim(preset: Profile) {
  return {
    id: preset.id,
    name: preset.name,
    bandCount: preset.bandCount === 31 ? 31 : 10,
    bands: preset.bands,
    effects: preset.effects,
    autoOn: preset.autoOn ?? false,
    autoName: preset.autoName ?? "",
    autoStrength: preset.autoStrength ?? 100,
    signature: preset.signature ?? "Reference",
    autoStack: preset.autoStack ?? true,
    fine: preset.fine ?? false,
    loudOn: preset.loudOn ?? false,
    loudRef: preset.loudRef ?? 100,
  };
}

function one(item: unknown): Profile | null {
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  const name = typeof row.name === "string" ? row.name.trim().slice(0, 28) : "";
  const id = typeof row.id === "string" ? row.id.trim().slice(0, 40) : "";
  if (!name || !id || BUILTIN.has(id)) return null;
  const raw = Array.isArray(row.bands) ? row.bands : [];
  const bandCount = row.bandCount === 31 && raw.length >= 31 ? 31 : 10;
  if (raw.length < bandCount) return null;
  const bands = raw.slice(0, bandCount).map((value) => clampDb(Number(value)));
  if (bands.some((value) => Number.isNaN(value))) return null;
  const fx = row.effects && typeof row.effects === "object" ? (row.effects as Record<string, unknown>) : {};
  return {
    id,
    name,
    bandCount,
    bands,
    effects: {
      clarity: clamp100(fx.clarity),
      ambience: clamp100(fx.ambience),
      punch: clamp100(fx.punch),
      width: clamp100(fx.width),
      bass: clamp100(fx.bass),
    },
    autoOn: Boolean(row.autoOn),
    autoName: typeof row.autoName === "string" ? row.autoName.slice(0, 80) : "",
    autoStrength: clamp100(row.autoStrength ?? 100),
    signature: typeof row.signature === "string" ? row.signature.slice(0, 24) : "Reference",
    autoStack: row.autoStack !== false,
    fine: Boolean(row.fine),
    loudOn: Boolean(row.loudOn),
    loudRef: Math.min(100, Math.max(40, Math.round(Number(row.loudRef ?? 100)) || 100)),
  };
}

function clampDb(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return Math.max(-12, Math.min(12, Math.round(value * 10) / 10));
}

function clamp100(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(100, Math.round(number)));
}
