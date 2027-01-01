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
import { signatureName } from "@/lib/audio/signature";
import { mergeProfiles } from "@/lib/audio/library";

const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export type SourceKind = "idle" | "demo" | "file" | "mic" | "tone";
export type OutputId = "speaker" | "wired" | "bluetooth";

type Curve = {
  bands: number[];
  bandCount: BandCount;
  effects: Effects;
  presetId: string;
  autoOn?: boolean;
  autoName?: string;
  autoStrength?: number;
  signature?: string;
};

const initialBands = [...(BUILTIN_PRESETS[1]?.bands ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])];
const initialEffects = { ...(BUILTIN_PRESETS[1]?.effects ?? ZERO_EFFECTS) };

function curveFrom(
  bands: number[],
  bandCount: BandCount,
  effects: Effects,
  presetId: string,
  autoOn = false,
  autoName = "",
  autoStrength = 100,
  signature = "Reference",
): Curve {
  return {
    bands: bands.slice(),
    bandCount,
    effects: { ...effects },
    presetId,
    autoOn,
    autoName,
    autoStrength,
    signature,
  };
}

function remember(current: EqState, patch: Partial<EqState>): Partial<EqState> {
  const bands = patch.bands ?? current.bands;
  const bandCount = patch.bandCount ?? current.bandCount;
  const effects = patch.effects ?? current.effects;
  const presetId = patch.presetId ?? current.presetId;
  const autoOn = patch.autoOn ?? current.autoOn;
  const autoName = patch.autoName ?? current.autoName;
  const autoStrength = patch.autoStrength ?? current.autoStrength;
  const signature = patch.signature ?? current.signature;
  return {
    ...patch,
    outputs: {
      ...current.outputs,
      [current.output]: curveFrom(bands, bandCount, effects, presetId, autoOn, autoName, autoStrength, signature),
    },
  };
}

type EqState = {
  bands: number[];
  bandCount: BandCount;
  effects: Effects;
  power: boolean;
  volume: number;
  presetId: string;
  custom: Profile[];
  output: OutputId;
  outputs: Record<OutputId, Curve>;
  autoOn: boolean;
  autoName: string;
  autoStrength: number;
  signature: string;
  loudOn: boolean;
  loudRef: number;
  autoStack: boolean;
  fine: boolean;
  recent: string[];
  source: SourceKind;
  fileName: string;
  message: string;
  setBand: (index: number, value: number) => void;
  setEffect: (key: keyof Effects, value: number) => void;
  setPower: (power: boolean) => void;
  setVolume: (volume: number) => void;
  setBandCount: (count: BandCount) => void;
  setOutput: (output: OutputId) => void;
  setAuto: (autoOn: boolean, autoName?: string) => void;
  setStrength: (autoStrength: number) => void;
  setSignature: (signature: string) => void;
  setLoud: (loudOn: boolean, loudRef?: number) => void;
  setAutoStack: (autoStack: boolean) => void;
  setFine: (fine: boolean) => void;
  applyPreset: (id: string) => void;
  saveCustom: (name: string) => void;
  deleteCustom: (id: string) => void;
  importProfiles: (incoming: Profile[]) => void;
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
      bands: initialBands.slice(),
      bandCount: 10,
      effects: { ...initialEffects },
      power: true,
      volume: 78,
      presetId: "music",
      custom: [],
      output: "speaker",
      autoOn: false,
      autoName: "",
      autoStrength: 100,
      signature: "Reference",
      loudOn: false,
      loudRef: 100,
      autoStack: true,
      fine: false,
      recent: [],
      outputs: {
        speaker: curveFrom(initialBands, 10, initialEffects, "music"),
        wired: curveFrom(initialBands, 10, initialEffects, "music"),
        bluetooth: curveFrom(initialBands, 10, initialEffects, "music"),
      },
      source: "idle",
      fileName: "",
      message: "Press play to hear the Music preset on a built-in loop.",
      setBand: (index, value) => {
        const bands = get().bands.slice();
        bands[index] = clampGain(value);
        const presetId = resolvePreset(bands, get().effects, get().presetId, get().custom, get().bandCount);
        set(remember(get(), { bands, presetId }));
      },
      setEffect: (key, value) => {
        const effects = { ...get().effects, [key]: clampEffect(value) };
        const presetId = resolvePreset(get().bands, effects, get().presetId, get().custom, get().bandCount);
        set(remember(get(), { effects, presetId }));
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
        set(remember(get(), { bandCount, bands }));
      },
      setOutput: (output) => {
        if (output === get().output) return;
        const outputs = {
          ...get().outputs,
          [get().output]: curveFrom(
            get().bands,
            get().bandCount,
            get().effects,
            get().presetId,
            get().autoOn,
            get().autoName,
            get().autoStrength,
            get().signature,
          ),
        };
        const next = outputs[output] ?? curveFrom(get().bands, get().bandCount, get().effects, get().presetId, false, "");
        set({
          output,
          outputs,
          bands: next.bands.slice(),
          bandCount: next.bandCount,
          effects: { ...next.effects },
          presetId: next.presetId,
          autoOn: next.autoOn ?? false,
          autoName: next.autoName ?? "",
          autoStrength: next.autoStrength ?? 100,
          signature: next.signature ?? "Reference",
          message: `${output === "speaker" ? "Speaker" : output === "wired" ? "Wired" : "Bluetooth"} curve loaded.`,
        });
      },
      setAuto: (autoOn, autoName) => {
        set(remember(get(), { autoOn, autoName: autoName ?? get().autoName }));
      },
      setStrength: (autoStrength) => {
        const next = Math.max(0, Math.min(100, Math.round(autoStrength)));
        set(remember(get(), { autoStrength: next }));
      },
      setSignature: (signature) => {
        set(remember(get(), { signature: signatureName(signature) }));
      },
      setLoud: (loudOn, loudRef) => set({ loudOn, loudRef: Math.min(100, Math.max(40, Math.round(loudRef ?? get().loudRef))) }),
      setAutoStack: (autoStack) => set({ autoStack }),
      setFine: (fine) => set({ fine }),
      applyPreset: (id) => {
        const toggleOff = get().presetId === id && id !== "flat";
        const nextId = toggleOff ? "flat" : id;
        const preset =
          BUILTIN_PRESETS.find((item) => item.id === nextId) ?? get().custom.find((item) => item.id === nextId);
        if (!preset) return;
        const bandCount: BandCount =
          !preset.builtin && (preset.bandCount === 31 || preset.bandCount === 10) ? preset.bandCount : get().bandCount;
        const bands = fitBands(preset, bandCount);
        const recent = toggleOff
          ? get().recent
          : [preset.id, ...get().recent.filter((item) => item !== preset.id)].slice(0, 3);
        const patch: Partial<EqState> = {
          bands,
          bandCount,
          effects: { ...preset.effects },
          presetId: preset.id,
          recent,
          message: `${preset.name} is on the ${bandCount}-band mixer.`,
        };
        if (preset.autoOn != null) {
          patch.autoOn = preset.autoOn;
          patch.autoName = preset.autoName ?? "";
          patch.autoStrength = preset.autoStrength ?? 100;
          patch.signature = signatureName(preset.signature);
          patch.autoStack = preset.autoStack ?? get().autoStack;
          patch.fine = preset.fine ?? get().fine;
        }
        if (preset.loudOn != null) {
          patch.loudOn = preset.loudOn;
          patch.loudRef = Math.min(100, Math.max(40, Math.round(preset.loudRef ?? get().loudRef)));
        }
        set(remember(get(), patch));
      },
      saveCustom: (name) => {
        const trimmed = name.trim().slice(0, 28);
        if (!trimmed) return;
        const state = get();
        const profile: Profile = {
          id: `mine-${Date.now()}`,
          name: trimmed,
          bands: state.bands.slice(),
          bandCount: state.bandCount,
          effects: { ...state.effects },
          autoOn: state.autoOn,
          autoName: state.autoName,
          autoStrength: state.autoStrength,
          signature: state.signature,
          autoStack: state.autoStack,
          fine: state.fine,
          loudOn: state.loudOn,
          loudRef: state.loudRef,
        };
        set(
          remember(state, {
            custom: [profile, ...state.custom.filter((item) => item.id !== profile.id)].slice(0, 40),
            presetId: profile.id,
            recent: [profile.id, ...state.recent.filter((item) => item !== profile.id)].slice(0, 3),
            message: `Saved ${trimmed}.`,
          }),
        );
      },
      deleteCustom: (id) => {
        set({
          custom: get().custom.filter((item) => item.id !== id),
          presetId: get().presetId === id ? "custom" : get().presetId,
          recent: get().recent.filter((item) => item !== id),
        });
      },
      importProfiles: (incoming) => {
        const custom = mergeProfiles(get().custom, incoming);
        const added = custom.length - get().custom.length;
        set({
          custom,
          message: added > 0 ? `Added ${added}. Profiles already here were left in place.` : "That file had no new profiles.",
        });
      },
      resetBands: () => {
        const bands = freqsFor(get().bandCount).map(() => 0);
        set(
          remember(get(), {
            bands,
            presetId: resolvePreset(bands, get().effects, "flat", get().custom, get().bandCount),
          }),
        );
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
        output: state.output,
        outputs: state.outputs,
        autoOn: state.autoOn,
        autoName: state.autoName,
        autoStrength: state.autoStrength,
        signature: state.signature,
        loudOn: state.loudOn,
        loudRef: state.loudRef,
        autoStack: state.autoStack,
        fine: state.fine,
        recent: state.recent,
      }),
    },
  ),
);
