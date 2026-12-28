import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  BUILTIN_PRESETS,
  ZERO_EFFECTS,
  clampEffect,
  clampGain,
  fitBands,
  freqsFor,
  resampleGains,
  type BandCount,
  type Effects,
  type Profile,
} from "@/lib/audio/profiles";

const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export type SourceKind = "idle" | "demo" | "file" | "mic" | "tone";

type EqState = {
  bands: number[];
  bandCount: BandCount;
  effects: Effects;
  power: boolean;
  volume: number;
  presetId: string;
  custom: Profile[];
  source: SourceKind;
  fileName: string;
  message: string;
  setBand: (index: number, value: number) => void;
  setEffect: (key: keyof Effects, value: number) => void;
  setPower: (power: boolean) => void;
  setVolume: (volume: number) => void;
  setBandCount: (count: BandCount) => void;
  applyPreset: (id: string) => void;
  saveCustom: (name: string) => void;
  deleteCustom: (id: string) => void;
  resetBands: () => void;
  setTransport: (source: SourceKind, fileName?: string, message?: string) => void;
};

function matches(effects: Effects, preset: Profile): boolean {
  return (Object.keys(preset.effects) as (keyof Effects)[]).every(
    (key) => preset.effects[key] === effects[key],
  );
}

function resolvePreset(
  bands: number[],
  effects: Effects,
  presetId: string,
  custom: Profile[],
  bandCount: BandCount,
): string {
  const current =
    BUILTIN_PRESETS.find((item) => item.id === presetId) ?? custom.find((item) => item.id === presetId);
  if (!current || !matches(effects, current)) return "custom";
  const fitted = fitBands(current, bandCount);
  return fitted.every((value, index) => value === bands[index]) ? current.id : "custom";
}

export const useEqStore = create<EqState>()(
  persist(
    (set, get) => ({
      bands: [...(BUILTIN_PRESETS[1]?.bands ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
      bandCount: 10,
      effects: { ...(BUILTIN_PRESETS[1]?.effects ?? ZERO_EFFECTS) },
      power: true,
      volume: 78,
      presetId: "music",
      custom: [],
      source: "idle",
      fileName: "",
      message: "Press play to hear the Music preset on a built-in loop.",
      setBand: (index, value) => {
        const bands = get().bands.slice();
        bands[index] = clampGain(value);
        set({ bands, presetId: resolvePreset(bands, get().effects, get().presetId, get().custom, get().bandCount) });
      },
      setEffect: (key, value) => {
        const effects = { ...get().effects, [key]: clampEffect(value) };
        set({ effects, presetId: resolvePreset(get().bands, effects, get().presetId, get().custom, get().bandCount) });
      },
      setPower: (power) => set({ power }),
      setVolume: (volume) => set({ volume: Math.min(100, Math.max(0, Math.round(volume))) }),
      setBandCount: (bandCount) => {
        if (bandCount === get().bandCount) return;
        const current =
          BUILTIN_PRESETS.find((item) => item.id === get().presetId) ??
          get().custom.find((item) => item.id === get().presetId);
        const bands =
          current && current.id !== "custom"
            ? fitBands(current, bandCount)
            : resampleGains(freqsFor(get().bandCount), get().bands, freqsFor(bandCount));
        set({ bandCount, bands });
      },
      applyPreset: (id) => {
        const preset =
          BUILTIN_PRESETS.find((item) => item.id === id) ?? get().custom.find((item) => item.id === id);
        if (!preset) return;
        const bandCount = get().bandCount;
        const bands = fitBands(preset, bandCount);
        set({
          bands,
          bandCount,
          effects: { ...preset.effects },
          presetId: preset.id,
          message: `${preset.name} is on the ${bandCount}-band mixer.`,
        });
      },
      saveCustom: (name) => {
        const trimmed = name.trim().slice(0, 28);
        if (!trimmed) return;
        const profile: Profile = {
          id: `mine-${Date.now()}`,
          name: trimmed,
          bands: get().bands.slice(),
          bandCount: get().bandCount,
          effects: { ...get().effects },
        };
        set({ custom: [profile, ...get().custom].slice(0, 12), presetId: profile.id });
      },
      deleteCustom: (id) => {
        set({
          custom: get().custom.filter((item) => item.id !== id),
          presetId: get().presetId === id ? "custom" : get().presetId,
        });
      },
      resetBands: () => {
        const bands = freqsFor(get().bandCount).map(() => 0);
        set({
          bands,
          presetId: resolvePreset(bands, get().effects, "flat", get().custom, get().bandCount),
        });
      },
      setTransport: (source, fileName, message) =>
        set({
          source,
          fileName: fileName ?? get().fileName,
          message: message ?? get().message,
        }),
    }),
    {
      name: "soundnote-eq",
      skipHydration: true,
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? memoryStorage : localStorage,
      ),
      partialize: (state) => ({
        bands: state.bands,
        bandCount: state.bandCount,
        effects: state.effects,
        power: state.power,
        volume: state.volume,
        presetId: state.presetId,
        custom: state.custom,
      }),
    },
  ),
);
