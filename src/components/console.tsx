import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bluetooth,
  ChevronRight,
  Download,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Speaker,
  Upload,
} from "lucide-react";
import { Fader } from "@/components/fader";
import { Stage } from "@/components/stage";
import { getEngine } from "@/lib/audio/engine";
import {
  BANDS,
  BUILTIN_PRESETS,
  formatDb,
  formatHz,
  freqsFor,
  qFor,
  type Effects,
} from "@/lib/audio/profiles";
import { findAuto, loadAutoEq, parseAutoText, rememberAuto, searchAuto } from "@/lib/audio/autoeq";
import { parseProfiles, profilesDocument } from "@/lib/audio/library";
import { listeningPhon, preampDb } from "@/lib/audio/response";
import { SIGNATURES } from "@/lib/audio/signature";
import { useEqStore, type OutputId } from "@/lib/audio/store";
import { LOOKS, borderColor, customLook, headerColor, infoColor, mix, subColor, useLook, withAlpha } from "@/lib/look";

const EFFECTS: { key: keyof Effects; label: string; hint: string }[] = [
  { key: "clarity", label: "Clarity", hint: "High shelf at 8 kHz" },
  { key: "ambience", label: "Ambience", hint: "Preview only" },
  { key: "punch", label: "Punch", hint: "Five-band expander" },
  { key: "width", label: "Width", hint: "Preview only" },
  { key: "bass", label: "Bass", hint: "Shelf at 80 Hz" },
];

export function Console() {
  const bands = useEqStore((s) => s.bands);
  const bandCount = useEqStore((s) => s.bandCount);
  const effects = useEqStore((s) => s.effects);
  const power = useEqStore((s) => s.power);
  const volume = useEqStore((s) => s.volume);
  const presetId = useEqStore((s) => s.presetId);
  const custom = useEqStore((s) => s.custom);
  const source = useEqStore((s) => s.source);
  const fileName = useEqStore((s) => s.fileName);
  const message = useEqStore((s) => s.message);
  const setBand = useEqStore((s) => s.setBand);
  const setEffect = useEqStore((s) => s.setEffect);
  const setPower = useEqStore((s) => s.setPower);
  const setVolume = useEqStore((s) => s.setVolume);
  const setBandCount = useEqStore((s) => s.setBandCount);
  const applyPreset = useEqStore((s) => s.applyPreset);
  const saveCustom = useEqStore((s) => s.saveCustom);
  const deleteCustom = useEqStore((s) => s.deleteCustom);
  const resetBands = useEqStore((s) => s.resetBands);
  const setTransport = useEqStore((s) => s.setTransport);
  const output = useEqStore((s) => s.output);
  const setOutput = useEqStore((s) => s.setOutput);
  const autoOn = useEqStore((s) => s.autoOn);
  const autoName = useEqStore((s) => s.autoName);
  const autoStrength = useEqStore((s) => s.autoStrength);
  const signature = useEqStore((s) => s.signature);
  const setAuto = useEqStore((s) => s.setAuto);
  const setStrength = useEqStore((s) => s.setStrength);
  const setSignature = useEqStore((s) => s.setSignature);
  const loudOn = useEqStore((s) => s.loudOn);
  const loudRef = useEqStore((s) => s.loudRef);
  const autoStack = useEqStore((s) => s.autoStack);
  const fine = useEqStore((s) => s.fine);
  const setLoud = useEqStore((s) => s.setLoud);
  const setAutoStack = useEqStore((s) => s.setAutoStack);
  const setFine = useEqStore((s) => s.setFine);
  const recent = useEqStore((s) => s.recent);
  const importProfiles = useEqStore((s) => s.importProfiles);
  const [intro, setIntro] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoQuery, setAutoQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState("");
  const [importText, setImportText] = useState("");
  const [importNote, setImportNote] = useState("");
  const [catalogReady, setCatalogReady] = useState(false);

  const [bypass, setBypass] = useState(false);
  const [naming, setNaming] = useState(false);
  const [loadOpen, setLoadOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);
  const wallRef = useRef<HTMLInputElement>(null);
  const look = useLook();
  const [presetsOpen, togglePresets] = useOpen("presets", true);
  const [eqOpen, toggleEq] = useOpen("eq", true);
  const [fxOpen, toggleFx] = useOpen("fx", true);
  const [btOpen, toggleBt] = useOpen("bluetooth", false);
  const [settingsOpen, toggleSettings] = useOpen("settings", false);
  const [statusOpen, toggleStatus] = useOpen("readout", true);

  useEffect(() => {
    const fill = () => {
      const state = useEqStore.getState();
      if (state.outputs?.speaker) return;
      const curve = {
        bands: state.bands.slice(),
        bandCount: state.bandCount,
        effects: { ...state.effects },
        presetId: state.presetId,
      };
      useEqStore.setState({
        output: "speaker",
        outputs: {
          speaker: curve,
          wired: { ...curve, bands: curve.bands.slice(), effects: { ...curve.effects } },
          bluetooth: { ...curve, bands: curve.bands.slice(), effects: { ...curve.effects } },
        },
      });
    };
    void useEqStore.persist.rehydrate().then(fill);
    if (window.localStorage.getItem("soundnote-intro") !== "1") setIntro(true);
    void loadAutoEq().then(() => setCatalogReady(true));
  }, []);

  useEffect(() => {
    getEngine().apply({
      bands,
      freqs: freqsFor(bandCount),
      q: qFor(bandCount),
      effects,
      power,
      volume,
      bypass,
      auto: autoOn
        ? (findAuto(autoName) ?? { name: autoName, preamp: 0, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] })
        : null,
      loudPhon: loudOn ? listeningPhon(volume, loudRef) : null,
      faders: !(autoOn && !autoStack),
      autoStrength,
      signature: autoOn ? signature : "Reference",
    });
  }, [bands, effects, power, volume, bypass, bandCount, autoOn, autoName, catalogReady, loudOn, loudRef, autoStack, autoStrength, signature]);

  async function run(task: () => Promise<void>, next: () => void) {
    setBusy(true);
    try {
      await task();
      next();
    } catch (error) {
      const text = error instanceof Error ? error.message : "Audio could not start.";
      setTransport("idle", "", text);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const root = document.documentElement;
    const panelAlpha = 1 - (look.panel / 100) * 0.82;
    root.style.setProperty("--color-bg", look.look.bg);
    root.style.setProperty("--color-surface", withAlpha(look.look.surface, panelAlpha));
    root.style.setProperty("--color-surface-2", withAlpha(mix(look.look.surface, look.look.fg, 0.14), panelAlpha));
    root.style.setProperty("--color-fg", headerColor(look.look));
    root.style.setProperty("--color-accent", look.look.accent);
    root.style.setProperty("--color-muted", subColor(look.look));
    root.style.setProperty("--color-border", borderColor(look.look));
    document.body.style.backgroundColor = look.look.bg;
    document.body.style.color = headerColor(look.look);
    if (look.wallpaper) {
      const veil = withAlpha(look.look.bg, 1 - look.veil / 100);
      document.body.style.backgroundImage = `linear-gradient(${veil}, ${veil}), url(${look.wallpaper})`;
      document.body.style.backgroundSize = "cover";
      document.body.style.backgroundPosition = "center";
      document.body.style.backgroundAttachment = "fixed";
    } else {
      document.body.style.backgroundImage = "";
    }
  }, [look.look, look.wallpaper, look.veil, look.panel]);

  const correction = autoOn
    ? (findAuto(autoName) ?? { name: autoName, preamp: 0, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] })
    : null;
  const phon = loudOn ? listeningPhon(volume, loudRef) : null;
  const faders = !(autoOn && !autoStack);
  const tilt = autoOn ? signature : null;
  const head = preampDb(
    bands,
    freqsFor(bandCount),
    qFor(bandCount),
    effects.bass,
    effects.clarity,
    48000,
    effects.punch,
    correction,
    phon,
    faders,
    autoStrength,
    tilt,
  );
  const playing = source === "demo" || source === "file" || source === "mic" || source === "tone";
  const activePreset =
    BUILTIN_PRESETS.find((preset) => preset.id === presetId) ?? custom.find((preset) => preset.id === presetId);
  const pins = recent
    .map((id) => BUILTIN_PRESETS.find((preset) => preset.id === id) ?? custom.find((preset) => preset.id === id))
    .filter((preset): preset is NonNullable<typeof preset> => Boolean(preset))
    .slice(0, 3);
  const bandLow = bands.length ? Math.min(...bands) : 0;
  const bandHigh = bands.length ? Math.max(...bands) : 0;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-3 py-3 sm:px-6 sm:py-6">
      <header className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-bg" aria-hidden>
              <Speaker className="size-4" />
            </span>
            <h1 className="truncate text-lg font-semibold tracking-tight text-fg">SoundNote</h1>
          </div>
          <p className="text-[11px] leading-tight text-muted">Equalizer for everything this phone plays</p>
          <button
            type="button"
            onClick={toggleStatus}
            className="mt-1 w-full whitespace-pre-line rounded-lg border border-border bg-surface px-1.5 py-1 text-left font-mono text-[10px] leading-tight font-semibold"
            style={statusOpen ? { color: infoColor(look.look) } : undefined}
          >
            {statusOpen ? previewStatus({ power, bypass, presetId, presetName: activePreset?.name, effects, output, autoName: autoOn ? autoName : "" }) : <span className="text-accent">Status</span>}
          </button>
          <div className="mt-2 flex gap-1">
            {(["speaker", "wired", "bluetooth"] as OutputId[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={output === id}
                onClick={() => setOutput(id)}
                className={`h-8 rounded-full px-3 text-xs ${
                  output === id ? "bg-accent text-bg" : "border border-border bg-surface text-fg"
                }`}
              >
                {id === "speaker" ? "Speaker" : id === "wired" ? "Wired" : "Bluetooth"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex w-[4.75rem] shrink-0 flex-col gap-1">
          <button
            type="button"
            aria-pressed={power}
            onClick={() => setPower(!power)}
            className={`h-7 rounded-full text-[11px] font-medium ${power ? "bg-accent text-bg" : "bg-surface text-fg"}`}
          >
            {power ? "On" : "Off"}
          </button>
          <button
            type="button"
            aria-pressed={bypass}
            onClick={() => setBypass((value) => !value)}
            className={`h-7 rounded-full text-[11px] ${
              bypass ? "bg-accent text-bg" : "border border-border bg-surface text-fg"
            }`}
          >
            Bypass
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={source === "tone"}
            onClick={() => {
              if (source === "tone") {
                getEngine().stop();
                setTransport("idle", "", "Test tone stopped.");
                return;
              }
              void run(
                () => getEngine().playTone(),
                () => setTransport("tone", "", "Test tone is running through the mixer."),
              );
            }}
            className={`h-7 rounded-full text-[11px] ${
              source === "tone" ? "bg-accent text-bg" : "border border-border bg-surface text-fg"
            }`}
          >
            {source === "tone" ? "Stop tone" : "Test tone"}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {[0, 1, 2].map((index) => {
          const preset = pins[index];
          return (
            <button
              key={preset?.id ?? `recent-${index}`}
              type="button"
              disabled={!preset}
              aria-pressed={preset ? presetId === preset.id : false}
              onClick={() => preset && applyPreset(preset.id)}
              className={`h-7 min-w-0 truncate rounded-full px-2 text-[11px] ${
                preset && presetId === preset.id
                  ? "bg-accent text-bg"
                  : "border border-border bg-surface text-fg disabled:text-muted"
              }`}
            >
              {preset?.name ?? "—"}
            </button>
          );
        })}
      </div>
      <div className="flex gap-1">
        {naming ? (
          <form
            className="flex min-w-0 flex-1 gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              saveCustom(draft);
              setDraft("");
              setNaming(false);
            }}
          >
            <input
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Profile name"
              aria-label="Profile name"
              className="h-7 min-w-0 flex-1 rounded-full border border-border bg-bg px-3 text-[11px] outline-none focus:border-accent"
            />
            <button type="submit" className="h-7 rounded-full bg-fg px-3 text-[11px] text-bg">
              Save
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setNaming(true)}
            className="h-7 flex-1 rounded-full border border-border bg-surface text-[11px] text-fg"
          >
            Save
          </button>
        )}
        <button
          type="button"
          aria-pressed={loadOpen}
          onClick={() => setLoadOpen((open) => !open)}
          className={`h-7 flex-1 rounded-full text-[11px] ${
            loadOpen ? "bg-accent text-bg" : "border border-border bg-surface text-fg"
          }`}
        >
          Load
        </button>
      </div>
      {loadOpen ? (
        <div className="rounded-xl border border-border bg-surface p-2">
          {custom.length === 0 ? (
            <p className="text-[11px] text-muted">Nothing saved yet.</p>
          ) : (
            <ul className="flex max-h-48 flex-col gap-1 overflow-auto">
              {custom.map((preset) => (
                <li key={preset.id} className="flex gap-1">
                  <button
                    type="button"
                    aria-pressed={presetId === preset.id}
                    onClick={() => {
                      applyPreset(preset.id);
                      setLoadOpen(false);
                    }}
                    className={`h-7 min-w-0 flex-1 truncate rounded-full px-2 text-[11px] ${
                      presetId === preset.id ? "bg-accent text-bg" : "border border-border bg-bg text-fg"
                    }`}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${preset.name}`}
                    onClick={() => deleteCustom(preset.id)}
                    className="h-7 w-16 shrink-0 rounded-full border border-border text-[11px] text-muted"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex gap-1">
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([profilesDocument(custom)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "soundnote-profiles.json";
                link.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-full border border-border text-[11px] text-fg"
            >
              <Download className="size-3" />
              To file
            </button>
            <button
              type="button"
              onClick={() => libRef.current?.click()}
              className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-full border border-border text-[11px] text-fg"
            >
              <Upload className="size-3" />
              From file
            </button>
          </div>
          <p className="mt-1 text-[10px] text-muted">From file adds profiles. It does not remove the ones already here.</p>
        </div>
      ) : null}
      </header>

      {intro ? (
        <section className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-muted">
          <p>
            Speaker, wired, and Bluetooth each keep their own curve on the phone. Width and Ambience here are
            preview-only. Punch uses the same five bands as the phone. Bluetooth is equalized only when the phone
            is not sending audio straight to the headset, and the mixer stays up only if the phone does not stop it
            to save battery.
          </p>
          <button
            type="button"
            className="mt-2 h-8 rounded-full bg-accent px-3 text-xs text-bg"
            onClick={() => {
              window.localStorage.setItem("soundnote-intro", "1");
              setIntro(false);
            }}
          >
            OK
          </button>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <div>
            <p className="text-xs tracking-wide text-muted uppercase">Response</p>
            {!bypass && power && head >= 0.25 ? (
              <p className="text-[11px] text-muted">Headroom {formatDb(-head)} dB</p>
            ) : null}
          </div>
          <p className="truncate text-sm text-fg">{bypass || !power ? "Bypassed" : message}</p>
        </div>
        <div className="h-32 sm:h-40">
          <Stage bands={faders ? bands : bands.map(() => 0)} centers={freqsFor(bandCount)} q={qFor(bandCount)} bass={effects.bass} clarity={effects.clarity} live={playing && power && !bypass} auto={correction} loudPhon={phon} faders={faders} strength={autoStrength} signature={signature} />
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setAutoOpen((open) => !open)}>
            <p className="text-sm font-semibold">AutoEq</p>
            <p className="truncate text-xs text-muted">{autoOn && autoName ? autoName : "Off"}</p>
          </button>
          <ThemeSwitch
            on={autoOn}
            label="AutoEq"
            onClick={() => {
              if (!autoOn && !autoName) {
                setAutoOpen(true);
                return;
              }
              setAuto(!autoOn, autoName);
            }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={autoStack}
            onClick={() => setAutoStack(!autoStack)}
            className={`h-8 rounded-full px-3 text-xs ${autoStack ? "border border-border text-fg" : "bg-accent text-bg"}`}
          >
            {autoStack ? "Stack" : "Replace"}
          </button>
          <button
            type="button"
            aria-pressed={fine}
            onClick={() => setFine(!fine)}
            className={`h-8 rounded-full px-3 text-xs ${fine ? "bg-accent text-bg" : "border border-border text-fg"}`}
          >
            {fine ? "Fine on" : "Fine"}
          </button>
        </div>
        <label className="mt-3 block text-xs text-fg">
          Strength {autoStrength}
          <input
            type="range"
            min={0}
            max={100}
            value={autoStrength}
            aria-label="Correction strength"
            onChange={(event) => setStrength(Number(event.target.value))}
            className="mt-1 h-8 w-full accent-accent"
          />
        </label>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {SIGNATURES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={signature === name}
              onClick={() => setSignature(name)}
              className={`h-7 truncate rounded-full px-1 text-[11px] ${signature === name ? "bg-accent text-bg" : "border border-border text-fg"}`}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-muted">
          100 is the full correction. A signature tilts it, and only while AutoEq is on.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 text-xs text-fg">
            Loudness
            <ThemeSwitch on={loudOn} label="Loudness" onClick={() => setLoud(!loudOn)} />
          </span>
        </div>
        <label className="mt-3 block text-xs text-muted">
          Flat at {loudRef}% volume
          <input
            type="range"
            min={40}
            max={100}
            value={loudRef}
            aria-label="Loudness reference"
            onChange={(event) => setLoud(loudOn, Number(event.target.value))}
            className="mt-1 h-8 w-full accent-accent"
          />
          <span className="text-[11px] text-muted">Quieter adds bass and treble.</span>
        </label>
        {autoOpen ? (
          <div className="mt-3">
            <input
              value={autoQuery}
              onChange={(event) => setAutoQuery(event.target.value)}
              placeholder="Search headphones"
              className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-sm text-fg"
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="h-8 rounded-full border border-border px-3 text-xs text-fg"
                onClick={() => setImportOpen((open) => !open)}
              >
                Import
              </button>
              <button
                type="button"
                className="h-8 rounded-full border border-border px-3 text-xs text-fg"
                onClick={() => {
                  void navigator.clipboard?.readText?.().then((text) => {
                    setImportText(text);
                    setImportOpen(true);
                  }).catch(() => setImportOpen(true));
                }}
              >
                Paste
              </button>
            </div>
            <ul className="mt-2 max-h-56 overflow-auto">
              {searchAuto(autoQuery, 60).map((entry) => (
                <li key={entry.name}>
                  <button
                    type="button"
                    className="w-full truncate px-1 py-1.5 text-left text-sm text-fg hover:text-accent"
                    onClick={() => {
                      setAuto(true, entry.name);
                      setAutoOpen(false);
                      setAutoQuery("");
                    }}
                  >
                    {entry.name}
                  </button>
                </li>
              ))}
            </ul>
            {importOpen ? (
              <div className="mt-2 grid gap-2">
                <input
                  value={importName}
                  onChange={(event) => setImportName(event.target.value)}
                  placeholder="Name"
                  className="h-9 rounded-lg border border-border bg-bg px-3 text-sm text-fg"
                />
                <textarea
                  value={importText}
                  onChange={(event) => setImportText(event.target.value)}
                  placeholder="Paste ParametricEQ or GraphicEQ"
                  rows={5}
                  className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-fg"
                />
                <button
                  type="button"
                  className="h-8 justify-self-start rounded-full bg-accent px-3 text-xs text-bg"
                  onClick={() => {
                    const parsed = parseAutoText(importName, importText);
                    if (!parsed) {
                      setImportNote("That text needs Preamp and Filter lines, or a GraphicEQ line.");
                      return;
                    }
                    rememberAuto(parsed);
                    setAuto(true, parsed.name);
                    setImportNote("");
                    setImportText("");
                    setImportOpen(false);
                    setAutoOpen(false);
                  }}
                >
                  Add
                </button>
                {importNote ? <p className="text-[10px] text-muted">{importNote}</p> : null}
              </div>
            ) : null}
            <p className="mt-1 text-[10px] text-muted">
              {catalogReady ? "AutoEq by Jaakko Pasanen, MIT." : "Loading profiles."}
            </p>
          </div>
        ) : null}
      </section>

      <Fold
        title="Presets"
        summary={`${activePreset?.name ?? "Custom"} · ${bandCount} band`}
        open={presetsOpen}
        onToggle={togglePresets}
      >
        <div className="grid grid-cols-4 gap-1">
          {BUILTIN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={presetId === preset.id}
              onClick={() => applyPreset(preset.id)}
              className={`h-7 truncate rounded-full px-1 text-[11px] ${
                presetId === preset.id ? "bg-accent text-bg" : "border border-border bg-bg text-fg"
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
        <input
          ref={libRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void file.text().then((text) => {
              const parsed = parseProfiles(text);
              if (!parsed) {
                setTransport(source, fileName, "That file is not a SoundNote profile list.");
                return;
              }
              importProfiles(parsed);
            });
          }}
        />
        {presetId === "custom" && (
          <p className="mt-2 text-xs text-muted">Custom curve, still on {bandCount} bands.</p>
        )}
      </Fold>

      <section className="flex flex-col gap-4 lg:flex-row">
        <Fold
          title="Equalizer"
          summary={`${bandCount} band · ${formatDb(bandLow)} to ${formatDb(bandHigh)} dB`}
          open={eqOpen}
          onToggle={toggleEq}
          className="min-w-0 flex-1"
        >
          <div className="mb-3 flex items-center justify-end gap-2">
            <div className="flex items-center gap-2">
              <div className="flex rounded-full border border-border p-0.5" role="group" aria-label="Band count">
                {([10, 31] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={bandCount === count}
                    onClick={() => setBandCount(count)}
                    className={`h-9 rounded-full px-3 text-sm ${
                      bandCount === count ? "bg-accent text-bg" : "text-muted"
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
              <button type="button" onClick={resetBands} className="inline-flex h-9 items-center gap-1.5 text-sm text-muted">
                <RotateCcw className="size-3.5" />
                Flat bands
              </button>
            </div>
          </div>
          <div className={bandCount === 10 ? "grid grid-cols-10 gap-1" : "flex gap-1 overflow-x-auto pb-2"}>
            {(bandCount === 31 ? freqsFor(31) : BANDS).map((hz, index) => (
              <div key={hz} className={bandCount === 31 ? "w-10 shrink-0" : "min-w-0"}>
                <Fader
                  label={formatHz(hz)}
                  value={bands[index] ?? 0}
                  onChange={(value) => setBand(index, value)}
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            {bandCount === 31
              ? "31 bands, one-third octave, ±12 dB. Scroll sideways. Double-tap a fader to zero it."
              : "10 bands, ±12 dB. Double-tap a fader to zero it. Switch to 31 for the fine grid."}
          </p>
        </Fold>

        <Fold
          title="Effects"
          summary={EFFECTS.map((effect) => `${effect.label.slice(0, 1)}${effects[effect.key]}`).join(" ")}
          open={fxOpen}
          onToggle={toggleFx}
          className="flex w-full flex-col lg:w-72"
        >
          {EFFECTS.map((effect) => (
            <label key={effect.key} className="block">
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-sm">{effect.label}</span>
                <span className="font-mono text-xs text-accent tabular-nums">{effects[effect.key]}</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={effects[effect.key]}
                aria-label={effect.label}
                onChange={(event) => setEffect(effect.key, Number(event.target.value))}
                className="mt-2 h-11 w-full accent-accent"
              />
              <span className="text-xs text-muted">{effect.hint}</span>
            </label>
          ))}
          <label className="mt-auto block border-t border-border pt-3">
            <span className="flex items-baseline justify-between">
              <span className="text-sm">Level</span>
              <span className="font-mono text-xs text-muted tabular-nums">{volume}</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              aria-label="Level"
              onChange={(event) => setVolume(Number(event.target.value))}
              className="mt-2 h-11 w-full accent-accent"
            />
          </label>
        </Fold>
      </section>

      <section
        className="rounded-2xl border border-dashed border-border bg-surface p-4"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) void loadFile(file);
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (source === "demo") {
                getEngine().stop();
                setTransport("idle", "", "Loop stopped.");
                return;
              }
              void run(
                () => getEngine().playDemo(),
                () => setTransport("demo", "", "Playing the built-in loop through the mixer."),
              );
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-bg"
          >
            {source === "demo" ? <Pause className="size-4" /> : <Play className="size-4" />}
            {source === "demo" ? "Stop loop" : "Play loop"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm"
          >
            <Upload className="size-4" />
            {fileName || "Your track"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (source === "mic") {
                getEngine().stop();
                setTransport("idle", "", "Microphone off.");
                return;
              }
              void run(
                () => getEngine().playMic(),
                () =>
                  setTransport(
                    "mic",
                    "",
                    "Microphone is live. Use headphones so the room does not feed back.",
                  ),
              );
            }}
            className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm ${
              source === "mic" ? "border-accent text-accent" : "border-border"
            }`}
          >
            <Mic className="size-4" />
            {source === "mic" ? "Mic on" : "Mic"}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void loadFile(file);
            event.target.value = "";
          }}
        />
        <p className="mt-3 text-sm text-muted">
          Drop a song anywhere on this panel. The browser mix is only for what you play here.
        </p>
      </section>

      <Fold
        title="Bluetooth"
        summary="Speaker, wired, and Bluetooth"
        open={btOpen}
        onToggle={toggleBt}
      >
        <div className="flex flex-col gap-4 lg:flex-row">
          <div>
            <div className="flex items-center gap-2">
              <Bluetooth className="size-4 text-accent" />
              <h2 className="text-base font-medium">Install on Android</h2>
            </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The APK is the system equalizer. It stays in a notification and inserts the same 10 or 31 band
            mixer, plus bass, clarity, width, and a limiter, on speaker, wired, and Bluetooth output —
            including other apps.
          </p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-fg">
            <li>Download SoundNote and open the file.</li>
            <li>If Android asks, allow install from this source.</li>
            <li>Turn it on and leave the notification up. That is the mixer staying attached.</li>
            <li>Play anything. Reconnect Bluetooth after the first enable so the route picks up the effect.</li>
          </ol>
        </div>
        <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl bg-bg p-4 lg:max-w-sm">
          <p className="text-sm leading-relaxed text-muted">
            Some phones send Bluetooth audio straight to the headset chip and skip every app’s EQ. If a
            headset ignores SoundNote, turn on Developer options, then Disable Bluetooth A2DP hardware offload,
            and reconnect. After that, Bluetooth goes through the same mixer as the speaker. On the phone, each
            headset keeps the curve and AutoEq profile you leave on it, and a matching packed profile turns on
            the first time that headset connects.
          </p>
          <a
            href="/soundnote.apk"
            download="SoundNote.apk"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-bg"
          >
            <Download className="size-4" />
            Download SoundNote APK
          </a>
        </div>
        </div>
      </Fold>

      <Fold
        title="Settings"
        summary={`${look.look.name}${look.wallpaper ? " · wallpaper" : ""}`}
        open={settingsOpen}
        onToggle={toggleSettings}
      >
        <p className="text-sm text-muted">Colors and one wallpaper, saved on this device and restored on every load.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {LOOKS.map((swatch) => (
            <button
              key={swatch.name}
              type="button"
              aria-pressed={look.look.name === swatch.name && look.look.accent === swatch.accent}
              onClick={() => look.choose(swatch)}
              className={`flex min-h-11 items-center gap-2 rounded-xl border px-2 py-1 text-left text-sm ${
                look.look.name === swatch.name && look.look.bg === swatch.bg
                  ? "border-accent"
                  : "border-border"
              }`}
            >
              <span className="flex h-6 w-8 overflow-hidden rounded-md" aria-hidden>
                <span className="h-full w-1/2" style={{ background: swatch.edge ?? swatch.bg }} />
                <span className="h-full w-1/2" style={{ background: swatch.accent }} />
              </span>
              {swatch.name}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["bg", "Background"],
              ["surface", "Cards"],
              ["accent", "Accent"],
              ["edge", "Borders"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block text-xs text-muted">
              {label}
              <input
                type="color"
                value={key === "edge" ? borderColor(look.look) : look.look[key]}
                aria-label={label}
                onChange={(event) =>
                  look.choose(customLook(look.look, { [key]: event.target.value }))
                }
                className="mt-1 h-11 w-full cursor-pointer rounded-lg border border-border bg-bg"
              />
            </label>
          ))}
        </div>
        <div className="mt-3">
          <p className="text-xs text-muted">Text</p>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {(
              [
                ["header", "Header", headerColor(look.look)],
                ["sub", "Sub", subColor(look.look)],
                ["info", "Info", infoColor(look.look)],
              ] as const
            ).map(([key, label, value]) => (
              <label key={key} className="block text-xs text-muted">
                {label}
                <input
                  type="color"
                  value={value}
                  aria-label={label}
                  onChange={(event) =>
                    look.choose(customLook(look.look, { [key]: event.target.value }))
                  }
                  className="mt-1 h-11 w-full cursor-pointer rounded-lg border border-border bg-bg"
                />
              </label>
            ))}
          </div>
        </div>
        <label className="mt-4 block text-xs text-muted">
          Wallpaper show {look.veil}
          <input
            type="range"
            min={0}
            max={100}
            value={look.veil}
            aria-label="Wallpaper transparency"
            onChange={(event) => look.setWallpaperShow(Number(event.target.value))}
            className="mt-2 h-11 w-full accent-accent"
          />
          <span className="text-xs text-muted">0 hides the photo. 100 lets it show through.</span>
        </label>
        <label className="mt-4 block text-xs text-muted">
          Panel transparency {look.panel}
          <input
            type="range"
            min={0}
            max={100}
            value={look.panel}
            aria-label="Panel transparency"
            onChange={(event) => look.setPanelTransparency(Number(event.target.value))}
            className="mt-2 h-11 w-full accent-accent"
          />
          <span className="text-xs text-muted">0 keeps panels solid. 100 lets the wallpaper through the cards.</span>
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => wallRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm"
          >
            Wallpaper
          </button>
          {look.wallpaper && (
            <button
              type="button"
              onClick={() => void look.clearWallpaper()}
              className="h-11 rounded-full border border-border px-4 text-sm text-muted"
            >
              Remove wallpaper
            </button>
          )}
          <button
            type="button"
            onClick={() => look.choose(LOOKS[0]!)}
            className="h-11 rounded-full px-4 text-sm text-muted"
          >
            Reset colors
          </button>
        </div>
        <input
          ref={wallRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void look.pickWallpaper(file);
            event.target.value = "";
          }}
        />
      </Fold>
    </main>
  );

  async function loadFile(file: File) {
    await run(
      () => getEngine().playFile(file),
      () => setTransport("file", file.name, `Playing ${file.name}.`),
    );
  }
}

function ThemeSwitch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className="relative h-7 w-12 shrink-0 rounded-full"
      style={{
        background: on
          ? "color-mix(in srgb, var(--color-accent) 45%, var(--color-bg))"
          : "color-mix(in srgb, var(--color-muted) 40%, var(--color-bg))",
      }}
    >
      <span
        className="absolute top-0.5 size-6 rounded-full"
        style={{
          left: on ? "1.25rem" : "0.125rem",
          background: on ? "var(--color-accent)" : "var(--color-muted)",
        }}
      />
    </button>
  );
}

function previewStatus(input: {
  power: boolean;
  bypass: boolean;
  presetId: string;
  presetName?: string;
  effects: Effects;
  output: OutputId;
  autoName?: string;
}) {
  const live = input.power && !input.bypass;
  const preset = !live
    ? "Off"
    : input.presetId === "flat"
      ? "Flat"
      : input.presetId === "custom" || !input.presetName
        ? "Custom"
        : input.presetName;
  const eq = !live ? "Off" : input.autoName ? `On · ${input.autoName}` : "On";
  const want =
    input.effects.clarity > 0 ||
    input.effects.bass > 0 ||
    input.effects.punch > 0 ||
    input.effects.width > 0 ||
    input.effects.ambience > 0;
  let effects = "Off";
  if (live && want) {
    const notes: string[] = [];
    if (input.effects.width > 0) notes.push("Width preview");
    if (input.effects.ambience > 0) notes.push("Ambience preview");
    effects = notes.length === 0 ? "On" : notes.join(" · ");
  }
  const bluetooth = !input.power ? "Off" : input.output === "bluetooth" ? "Preview" : "Off";
  return `Preset     ${preset}\nEQ         ${eq}\nEffects    ${effects}\nBluetooth  ${bluetooth}`;
}

function useOpen(key: string, initial: boolean) {
  const [open, setOpen] = useState(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("soundnote-folds");
      if (!raw) return;
      const value = (JSON.parse(raw) as Record<string, boolean>)[key];
      if (typeof value === "boolean") setOpen(value);
    } catch {
      /* ignore a bad cache */
    }
  }, [key]);
  function toggle() {
    setOpen((current) => {
      const next = !current;
      try {
        const raw = localStorage.getItem("soundnote-folds");
        const data = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
        data[key] = next;
        localStorage.setItem("soundnote-folds", JSON.stringify(data));
      } catch {
        /* ignore */
      }
      return next;
    });
  }
  return [open, toggle] as const;
}

function Fold({
  title,
  summary,
  open,
  onToggle,
  className,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-2xl border border-border bg-surface ${className ?? ""}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
      >
        <ChevronRight className={`size-4 shrink-0 text-muted ${open ? "rotate-90" : ""}`} />
        <span className="text-sm font-medium">{title}</span>
        {!open && <span className="min-w-0 flex-1 truncate text-right text-xs text-muted">{summary}</span>}
      </button>
      {open ? <div className="flex flex-col gap-4 px-3 pb-4 sm:px-4">{children}</div> : null}
    </section>
  );
}
