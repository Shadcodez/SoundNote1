import { useEffect, useState } from "react";

export type Look = {
  name: string;
  bg: string;
  surface: string;
  fg: string;
  accent: string;
  /** Title at the top. Falls back to fg. */
  header?: string;
  /** The line under the title. Falls back to a muted mix. */
  sub?: string;
  /** The status readout. Falls back to fg. */
  info?: string;
  /** Optional neon edge. Used for borders when set. */
  edge?: string;
};

export const LOOKS: Look[] = [
  { name: "Studio", bg: "#101114", surface: "#1a1d22", fg: "#f2efe9", accent: "#e8a04a" },
  { name: "Paper", bg: "#f3efe6", surface: "#fffdf8", fg: "#1c1915", accent: "#b86b1a" },
  { name: "Ink", bg: "#0a0a0a", surface: "#161616", fg: "#f4f4f4", accent: "#d0d0d0" },
  { name: "Neon", bg: "#070707", surface: "#141414", fg: "#fff7f0", accent: "#ff6a00", edge: "#ff6a00" },
  { name: "Brass", bg: "#f4ead8", surface: "#fff8ee", fg: "#2a1c12", accent: "#7c5424", edge: "#b08d57" },
  { name: "Mint", bg: "#313338", surface: "#3f4248", fg: "#f2f3f5", accent: "#3ddec8" },
  { name: "Retrowave", bg: "#0c0618", surface: "#1a0d2e", fg: "#f7e9ff", accent: "#ff4ecd", edge: "#3de0ff" },
  { name: "Winter Sunrise", bg: "#12161c", surface: "#1e242c", fg: "#f6f1ea", accent: "#e99258", edge: "#d7b08a" },
];

const LOOK_KEY = "soundnote-look";
const VEIL_KEY = "soundnote-veil";
const PANEL_KEY = "soundnote-panel";
const WALL_KIND = "soundnote-wall-kind";

export function mix(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const ch = pa.map((v, i) => Math.round(v + (pb[i]! - v) * t));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    Number.parseInt(full.slice(0, 2), 16) || 0,
    Number.parseInt(full.slice(2, 4), 16) || 0,
    Number.parseInt(full.slice(4, 6), 16) || 0,
  ];
}

export function headerColor(look: Look): string {
  return look.header ?? look.fg;
}

export function subColor(look: Look): string {
  return look.sub ?? mix(look.fg, look.bg, 0.45);
}

export function infoColor(look: Look): string {
  return look.info ?? look.fg;
}

export function borderColor(look: Look): string {
  return look.edge ?? mix(look.surface, look.fg, 0.22);
}

export function customLook(look: Look, patch: Partial<Look>): Look {
  return {
    ...look,
    name: "Custom",
    header: look.header ?? look.fg,
    sub: look.sub ?? mix(look.fg, look.bg, 0.45),
    info: look.info ?? look.fg,
    edge: look.edge ?? mix(look.surface, look.fg, 0.22),
    ...patch,
  };
}

export function loadLook(): Look {
  if (typeof window === "undefined") return LOOKS[0]!;
  try {
    const raw = localStorage.getItem(LOOK_KEY);
    if (!raw) return LOOKS[0]!;
    const parsed = JSON.parse(raw) as Look;
    if (parsed.name === "Pine") return LOOKS.find((look) => look.name === "Neon") ?? LOOKS[0]!;
    if (parsed.name === "Ember") return LOOKS.find((look) => look.name === "Brass") ?? LOOKS[0]!;
    if (!parsed.bg || !parsed.surface || !parsed.fg || !parsed.accent) return LOOKS[0]!;
    return parsed;
  } catch {
    return LOOKS[0]!;
  }
}

export function saveLook(look: Look) {
  localStorage.setItem(LOOK_KEY, JSON.stringify(look));
}

export function loadVeil(): number {
  if (typeof window === "undefined") return 20;
  const raw = Number(localStorage.getItem(VEIL_KEY));
  if (!Number.isFinite(raw)) return 20;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

export function saveVeil(value: number) {
  localStorage.setItem(VEIL_KEY, String(value));
}

export function loadPanel(): number {
  if (typeof window === "undefined") return 0;
  const raw = Number(localStorage.getItem(PANEL_KEY));
  if (!Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

export function savePanel(value: number) {
  localStorage.setItem(PANEL_KEY, String(value));
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("soundnote", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("files")) req.result.createObjectStore("files");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function readWallpaper(): Promise<Blob | null> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("files", "readonly");
      const req = tx.objectStore("files").get("wallpaper");
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function writeWallpaper(blob: Blob | null) {
  const db = await openDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      if (blob) store.put(blob, "wallpaper");
      else store.delete("wallpaper");
      tx.oncomplete = () => resolve(null);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  return blob ?? file;
}

export function useLook() {
  const [look, setLook] = useState<Look>(LOOKS[0]!);
  const [wallpaper, setWallpaper] = useState<string | null>(null);
  const [veil, setVeil] = useState(20);
  const [panel, setPanel] = useState(0);

  useEffect(() => {
    setLook(loadLook());
    setVeil(loadVeil());
    setPanel(loadPanel());
    let url: string | null = null;
    let alive = true;
    void readWallpaper()
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setWallpaper(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  function choose(next: Look) {
    setLook(next);
    saveLook(next);
    const bundled = next.name === "Winter Sunrise" ? "/wall-winter.jpg" : next.name === "Retrowave" ? "/wall-retro.jpg" : "";
    const kind = localStorage.getItem(WALL_KIND) ?? "";
    if (bundled) {
      setVeil(68);
      saveVeil(68);
      setPanel(40);
      savePanel(40);
      void fetch(bundled)
        .then((response) => response.blob())
        .then(async (blob) => {
          await writeWallpaper(blob);
          localStorage.setItem(WALL_KIND, next.name === "Winter Sunrise" ? "winter" : "retro");
          setWallpaper((prev) => {
            if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        })
        .catch(() => {});
      return;
    }
    if (kind === "winter" || kind === "retro") {
      localStorage.setItem(WALL_KIND, "");
      void writeWallpaper(null);
      setWallpaper((prev) => {
        if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }

  async function pickWallpaper(file: File) {
    const blob = await compressImage(file);
    await writeWallpaper(blob);
    localStorage.setItem(WALL_KIND, "user");
    setWallpaper((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
  }

  async function clearWallpaper() {
    await writeWallpaper(null);
    localStorage.setItem(WALL_KIND, "");
    setWallpaper((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return null;
    });
  }

  function setWallpaperShow(value: number) {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    setVeil(next);
    saveVeil(next);
  }

  function setPanelTransparency(value: number) {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    setPanel(next);
    savePanel(next);
  }

  return { look, choose, wallpaper, pickWallpaper, clearWallpaper, veil, setWallpaperShow, panel, setPanelTransparency };
}
