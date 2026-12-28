import { r as __toESM } from "../_runtime.mjs";
import { Wt as require_react, y as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as Save, c as Play, d as Download, f as Bluetooth, i as Speaker, l as Pause, o as RotateCcw, r as Trash2, s as Power, t as Upload, u as Mic } from "../_libs/lucide-react.mjs";
import { n as persist, r as create, t as createJSONStorage } from "../_libs/zustand.mjs";
// node_modules/.nitro/vite/services/ssr/assets/routes-BeMUITik.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var BANDS_10 = [
	32,
	64,
	125,
	250,
	500,
	1e3,
	2e3,
	4e3,
	8e3,
	16e3
];
/** ISO 1/3-octave centers, 20 Hz through 20 kHz. */
var BANDS_31 = [
	20,
	25,
	31.5,
	40,
	50,
	63,
	80,
	100,
	125,
	160,
	200,
	250,
	315,
	400,
	500,
	630,
	800,
	1e3,
	1250,
	1600,
	2e3,
	2500,
	3150,
	4e3,
	5e3,
	6300,
	8e3,
	1e4,
	12500,
	16e3,
	2e4
];
var BANDS = BANDS_10;
var ZERO_EFFECTS = {
	clarity: 0,
	ambience: 0,
	punch: 0,
	width: 0,
	bass: 0
};
function bands(values) {
	return values.slice(0, 10);
}
var BUILTIN_PRESETS = [
	{
		id: "flat",
		name: "Flat",
		builtin: true,
		bands: bands([
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0
		]),
		effects: { ...ZERO_EFFECTS }
	},
	{
		id: "music",
		name: "Music",
		builtin: true,
		bands: bands([
			2,
			3,
			1.5,
			0,
			-1,
			1,
			2,
			2.5,
			2,
			1
		]),
		effects: {
			clarity: 42,
			ambience: 16,
			punch: 30,
			width: 24,
			bass: 34
		}
	},
	{
		id: "cinema",
		name: "Cinema",
		builtin: true,
		bands: bands([
			3.5,
			4,
			2,
			0,
			-1.5,
			1,
			2,
			1.5,
			2,
			1
		]),
		effects: {
			clarity: 36,
			ambience: 52,
			punch: 42,
			width: 64,
			bass: 46
		}
	},
	{
		id: "game",
		name: "Game",
		builtin: true,
		bands: bands([
			1,
			2,
			.5,
			-1,
			0,
			2.5,
			4,
			3,
			2,
			1
		]),
		effects: {
			clarity: 50,
			ambience: 10,
			punch: 48,
			width: 58,
			bass: 18
		}
	},
	{
		id: "voice",
		name: "Voice",
		builtin: true,
		bands: bands([
			-3,
			-3.5,
			-1,
			.5,
			2.5,
			4,
			4.5,
			2.5,
			.5,
			-1
		]),
		effects: {
			clarity: 58,
			ambience: 4,
			punch: 20,
			width: 6,
			bass: 6
		}
	},
	{
		id: "night",
		name: "Night",
		builtin: true,
		bands: bands([
			-4,
			-2,
			-.5,
			0,
			1,
			1.5,
			.5,
			-2,
			-4,
			-6
		]),
		effects: {
			clarity: 18,
			ambience: 8,
			punch: 12,
			width: 10,
			bass: 4
		}
	},
	{
		id: "low",
		name: "Low End",
		builtin: true,
		bands: bands([
			6,
			5,
			3.5,
			1.5,
			0,
			0,
			.5,
			.5,
			0,
			0
		]),
		effects: {
			clarity: 12,
			ambience: 8,
			punch: 28,
			width: 12,
			bass: 72
		}
	},
	{
		id: "focus",
		name: "Focus",
		builtin: true,
		bands: bands([
			-2,
			-1,
			0,
			1,
			2,
			3,
			2.5,
			1,
			0,
			-1
		]),
		effects: {
			clarity: 46,
			ambience: 0,
			punch: 16,
			width: 0,
			bass: 8
		}
	}
];
function formatHz(hz) {
	if (hz >= 1e3) {
		const k = hz / 1e3;
		return `${Number.isInteger(k) ? String(k) : String(Math.round(k * 100) / 100)}k`;
	}
	return Number.isInteger(hz) ? String(hz) : String(hz);
}
function formatDb(value) {
	const rounded = Math.round(value * 2) / 2;
	if (rounded === 0) return "0";
	const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
	return rounded > 0 ? `+${text}` : text;
}
function clampGain(value) {
	return Math.min(12, Math.max(-12, Math.round(value * 2) / 2));
}
function clampEffect(value) {
	return Math.min(100, Math.max(0, Math.round(value)));
}
function freqsFor(count) {
	return count === 31 ? [...BANDS_31] : [...BANDS_10];
}
function qFor(count) {
	return count === 31 ? 4.32 : 1.4;
}
/** Log-frequency interpolation so a 10-band curve and a 31-band curve share a shape. */
function resampleGains(srcFreqs, srcGains, dstFreqs) {
	const logs = srcFreqs.map((freq) => Math.log(freq));
	return dstFreqs.map((freq) => {
		const x = Math.log(freq);
		if (x <= logs[0]) return clampGain(srcGains[0] ?? 0);
		const last = logs.length - 1;
		if (x >= logs[last]) return clampGain(srcGains[last] ?? 0);
		let i = 1;
		while (i < last && logs[i] < x) i += 1;
		const span = logs[i] - logs[i - 1];
		const t = span === 0 ? 0 : (x - logs[i - 1]) / span;
		return clampGain((srcGains[i - 1] ?? 0) * (1 - t) + (srcGains[i] ?? 0) * t);
	});
}
function fitBands(preset, count) {
	return resampleGains(freqsFor(preset.bandCount === 31 ? 31 : 10), preset.bands, freqsFor(count));
}
var MIN = -12;
var MAX = 12;
function clamp(value) {
	return Math.min(MAX, Math.max(MIN, Math.round(value * 2) / 2));
}
function Fader({ value, label, onChange }) {
	const track = (0, import_react.useRef)(null);
	function fromClientY(clientY) {
		const el = track.current;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const span = rect.height || 1;
		onChange(clamp(MAX - Math.min(1, Math.max(0, (clientY - rect.top) / span)) * 24));
	}
	const top = (MAX - value) / 24 * 100;
	const zero = 50;
	const fillTop = Math.min(top, zero);
	const fillHeight = Math.abs(top - zero);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-col items-center gap-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				ref: track,
				role: "slider",
				tabIndex: 0,
				"aria-valuemin": MIN,
				"aria-valuemax": MAX,
				"aria-valuenow": value,
				"aria-valuetext": `${formatDb(value)} decibels`,
				"aria-label": `${label} hertz`,
				className: "relative h-40 w-full touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-52",
				onPointerDown: (event) => {
					event.currentTarget.setPointerCapture(event.pointerId);
					fromClientY(event.clientY);
				},
				onPointerMove: (event) => {
					if (event.currentTarget.hasPointerCapture(event.pointerId)) fromClientY(event.clientY);
				},
				onDoubleClick: () => onChange(0),
				onKeyDown: (event) => {
					if (event.key === "ArrowUp" || event.key === "ArrowRight") {
						event.preventDefault();
						onChange(clamp(value + .5));
					} else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
						event.preventDefault();
						onChange(clamp(value - .5));
					} else if (event.key === "PageUp") onChange(clamp(value + 3));
					else if (event.key === "PageDown") onChange(clamp(value - 3));
					else if (event.key === "Home") onChange(MIN);
					else if (event.key === "End") onChange(MAX);
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-surface-2" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "absolute left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-accent",
						style: {
							top: `${fillTop}%`,
							height: `${fillHeight}%`
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "absolute left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent bg-fg shadow-sm",
						style: { top: `${top}%` }
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: `font-mono text-xs tabular-nums ${value === 0 ? "text-muted" : "text-accent"}`,
				children: formatDb(value)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "font-mono text-xs tracking-tight whitespace-nowrap text-muted",
				children: label
			})
		]
	});
}
function noiseBuffer(ctx, seconds) {
	const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	let seed = 19088743;
	for (let i = 0; i < length; i++) {
		seed = seed * 1664525 + 0x3c6ef35f >>> 0;
		data[i] = seed / 0xffffffff * 2 - 1;
	}
	return buffer;
}
function tone(ctx, dest, type, freq, time, dur, gain) {
	const osc = ctx.createOscillator();
	const amp = ctx.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(freq, time);
	amp.gain.setValueAtTime(1e-4, time);
	amp.gain.exponentialRampToValueAtTime(gain, time + .012);
	amp.gain.exponentialRampToValueAtTime(1e-4, time + dur);
	osc.connect(amp);
	amp.connect(dest);
	osc.start(time);
	osc.stop(time + dur + .02);
}
function kick(ctx, dest, time) {
	const osc = ctx.createOscillator();
	const amp = ctx.createGain();
	osc.type = "sine";
	osc.frequency.setValueAtTime(168, time);
	osc.frequency.exponentialRampToValueAtTime(46, time + .11);
	amp.gain.setValueAtTime(.85, time);
	amp.gain.exponentialRampToValueAtTime(1e-4, time + .28);
	osc.connect(amp);
	amp.connect(dest);
	osc.start(time);
	osc.stop(time + .3);
}
function hat(ctx, dest, buffer, time, gain) {
	const src = ctx.createBufferSource();
	const bp = ctx.createBiquadFilter();
	const amp = ctx.createGain();
	src.buffer = buffer;
	bp.type = "highpass";
	bp.frequency.value = 6500;
	amp.gain.setValueAtTime(gain, time);
	amp.gain.exponentialRampToValueAtTime(1e-4, time + .045);
	src.connect(bp);
	bp.connect(amp);
	amp.connect(dest);
	src.start(time);
	src.stop(time + .06);
}
/** A short stereo loop with bass, hats, and a lead so every effect is audible. */
async function renderDemoLoop() {
	const sampleRate = 48e3;
	const beat = .6;
	const bars = 4;
	const duration = 16 * beat;
	const offline = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
	const bus = offline.createGain();
	bus.gain.value = .85;
	const merger = offline.createChannelMerger(2);
	bus.connect(merger, 0, 0);
	bus.connect(merger, 0, 1);
	merger.connect(offline.destination);
	const hats = noiseBuffer(offline, .08);
	const bassNotes = [
		55,
		55,
		65.41,
		82.41,
		49,
		55,
		43.65,
		82.41
	];
	const lead = [
		440,
		523.25,
		659.25,
		587.33,
		493.88,
		440,
		392,
		523.25
	];
	for (let bar = 0; bar < bars; bar++) {
		const start = bar * 4 * beat;
		for (let step = 0; step < 8; step++) hat(offline, bus, hats, start + step * (beat / 2), step % 2 === 0 ? .09 : .045);
		kick(offline, bus, start);
		kick(offline, bus, start + beat * 1.5);
		kick(offline, bus, start + beat * 2);
		kick(offline, bus, start + beat * 3.5);
		const note = bassNotes[bar % bassNotes.length] ?? 55;
		tone(offline, bus, "sawtooth", note, start, beat * 3.6, .11);
		tone(offline, bus, "triangle", note * 2, start, beat * 3.6, .04);
		const chord = [
			note * 4,
			note * 5,
			note * 6
		];
		for (const freq of chord) tone(offline, bus, "triangle", freq, start, beat * 3.8, .035);
		for (let i = 0; i < 4; i++) tone(offline, bus, "square", lead[(bar * 2 + i % 2) % lead.length] ?? 440, start + i * beat, beat * .42, .03);
	}
	return offline.startRendering();
}
function exciterCurve() {
	const n = 1024;
	const curve = new Float32Array(new ArrayBuffer(n * 4));
	const k = 8;
	const norm = Math.tanh(k);
	for (let i = 0; i < n; i++) {
		const x = i / 1023 * 2 - 1;
		curve[i] = Math.tanh(k * x) / norm;
	}
	return curve;
}
var SonaraEngine = class {
	ctx = null;
	input = null;
	dry = null;
	wet = null;
	master = null;
	analyser = null;
	bands = [];
	chainFreqs = [];
	chainQ = 0;
	bass = null;
	exciter = null;
	punch = null;
	makeup = null;
	side = null;
	send = null;
	feedbackL = null;
	feedbackR = null;
	media = null;
	mediaSource = null;
	micStream = null;
	micSource = null;
	demoBuffer = null;
	demoNode = null;
	current = null;
	snapshot = null;
	building = null;
	get analyserNode() {
		return this.analyser;
	}
	async ensure() {
		if (!this.ctx) {
			const ctx = new AudioContext();
			this.ctx = ctx;
			this.building = this.build(ctx);
		}
		await this.building;
		if (this.ctx.state !== "running") await this.ctx.resume();
		if (this.snapshot) this.push(this.snapshot);
		return this.ctx;
	}
	apply(snapshot) {
		this.snapshot = snapshot;
		if (this.ctx && this.master) this.push(snapshot);
	}
	async playDemo() {
		const ctx = await this.ensure();
		this.stopSources();
		if (!this.demoBuffer) this.demoBuffer = await renderDemoLoop();
		const node = ctx.createBufferSource();
		node.buffer = this.demoBuffer;
		node.loop = true;
		node.connect(this.input);
		node.start();
		this.demoNode = node;
		this.current = node;
	}
	async playFile(file) {
		const ctx = await this.ensure();
		this.stopSources();
		if (!this.media) {
			const audio = new Audio();
			audio.loop = true;
			audio.preload = "auto";
			this.media = audio;
			this.mediaSource = ctx.createMediaElementSource(audio);
		}
		const url = this.media.src;
		if (url.startsWith("blob:")) URL.revokeObjectURL(url);
		this.media.src = URL.createObjectURL(file);
		this.mediaSource.connect(this.input);
		this.current = this.mediaSource;
		await this.media.play();
	}
	async playMic() {
		const ctx = await this.ensure();
		this.stopSources();
		const stream = await navigator.mediaDevices.getUserMedia({ audio: {
			echoCancellation: true,
			noiseSuppression: false,
			autoGainControl: false
		} });
		const source = ctx.createMediaStreamSource(stream);
		source.connect(this.input);
		this.micStream = stream;
		this.micSource = source;
		this.current = source;
	}
	pauseFile() {
		this.media?.pause();
	}
	async resumeFile() {
		await this.ensure();
		if (this.media && this.media.src) {
			this.stopMic();
			this.stopDemo();
			try {
				this.mediaSource?.disconnect();
			} catch {}
			this.mediaSource?.connect(this.input);
			this.current = this.mediaSource;
			await this.media.play();
		}
	}
	stop() {
		this.stopSources();
	}
	stopSources() {
		this.stopDemo();
		this.stopMic();
		this.media?.pause();
		try {
			this.mediaSource?.disconnect();
		} catch {}
		this.current = null;
	}
	stopDemo() {
		try {
			this.demoNode?.stop();
		} catch {}
		try {
			this.demoNode?.disconnect();
		} catch {}
		this.demoNode = null;
	}
	stopMic() {
		this.micStream?.getTracks().forEach((track) => track.stop());
		this.micStream = null;
		try {
			this.micSource?.disconnect();
		} catch {}
		this.micSource = null;
	}
	async build(ctx) {
		const input = ctx.createGain();
		input.channelCount = 2;
		input.channelCountMode = "explicit";
		input.channelInterpretation = "speakers";
		const dry = ctx.createGain();
		const wet = ctx.createGain();
		const master = ctx.createGain();
		const analyser = ctx.createAnalyser();
		analyser.fftSize = 2048;
		analyser.smoothingTimeConstant = .72;
		analyser.minDecibels = -92;
		analyser.maxDecibels = -8;
		const filters = BANDS.map((freq) => {
			const filter = ctx.createBiquadFilter();
			filter.type = "peaking";
			filter.frequency.value = freq;
			filter.Q.value = 1.4;
			filter.gain.value = 0;
			return filter;
		});
		filters.reduce((prev, next) => {
			prev.connect(next);
			return next;
		});
		input.connect(filters[0]);
		const bass = ctx.createBiquadFilter();
		bass.type = "lowshelf";
		bass.frequency.value = 80;
		bass.gain.value = 0;
		filters[filters.length - 1].connect(bass);
		const high = ctx.createBiquadFilter();
		high.type = "highpass";
		high.frequency.value = 3200;
		high.Q.value = .7;
		const shaper = ctx.createWaveShaper();
		shaper.curve = exciterCurve();
		shaper.oversample = "2x";
		const exciter = ctx.createGain();
		exciter.gain.value = 0;
		bass.connect(high);
		high.connect(shaper);
		shaper.connect(exciter);
		const body = ctx.createGain();
		bass.connect(body);
		const punch = ctx.createDynamicsCompressor();
		punch.threshold.value = 0;
		punch.knee.value = 12;
		punch.ratio.value = 1;
		punch.attack.value = .008;
		punch.release.value = .2;
		const makeup = ctx.createGain();
		body.connect(punch);
		exciter.connect(punch);
		punch.connect(makeup);
		const splitter = ctx.createChannelSplitter(2);
		const merger = ctx.createChannelMerger(2);
		const mid = ctx.createGain();
		const sideSum = ctx.createGain();
		const side = ctx.createGain();
		const midL = ctx.createGain();
		const midR = ctx.createGain();
		const invR = ctx.createGain();
		midL.gain.value = .5;
		midR.gain.value = .5;
		invR.gain.value = -.5;
		side.gain.value = 1;
		makeup.connect(splitter);
		splitter.connect(midL, 0);
		splitter.connect(midR, 1);
		midL.connect(mid);
		midR.connect(mid);
		const sideL = ctx.createGain();
		sideL.gain.value = .5;
		splitter.connect(sideL, 0);
		splitter.connect(invR, 1);
		sideL.connect(sideSum);
		invR.connect(sideSum);
		sideSum.connect(side);
		mid.connect(merger, 0, 0);
		mid.connect(merger, 0, 1);
		side.connect(merger, 0, 0);
		const sideNeg = ctx.createGain();
		sideNeg.gain.value = -1;
		side.connect(sideNeg);
		sideNeg.connect(merger, 0, 1);
		const delayL = ctx.createDelay(.2);
		const delayR = ctx.createDelay(.2);
		delayL.delayTime.value = .029;
		delayR.delayTime.value = .043;
		const fbFilterL = ctx.createBiquadFilter();
		const fbFilterR = ctx.createBiquadFilter();
		fbFilterL.type = "lowpass";
		fbFilterR.type = "lowpass";
		fbFilterL.frequency.value = 4200;
		fbFilterR.frequency.value = 4200;
		const feedbackL = ctx.createGain();
		const feedbackR = ctx.createGain();
		feedbackL.gain.value = 0;
		feedbackR.gain.value = 0;
		const send = ctx.createGain();
		send.gain.value = 0;
		const returnGain = ctx.createGain();
		returnGain.gain.value = .9;
		merger.connect(send);
		send.connect(delayL);
		send.connect(delayR);
		delayL.connect(fbFilterL);
		delayR.connect(fbFilterR);
		fbFilterL.connect(feedbackL);
		fbFilterR.connect(feedbackR);
		feedbackL.connect(delayR);
		feedbackR.connect(delayL);
		fbFilterL.connect(returnGain);
		fbFilterR.connect(returnGain);
		const mix = ctx.createGain();
		merger.connect(mix);
		returnGain.connect(mix);
		const limiter = ctx.createDynamicsCompressor();
		limiter.threshold.value = -1.8;
		limiter.knee.value = 1;
		limiter.ratio.value = 18;
		limiter.attack.value = .002;
		limiter.release.value = .08;
		mix.connect(limiter);
		limiter.connect(wet);
		input.connect(dry);
		dry.connect(master);
		wet.connect(master);
		master.connect(analyser);
		analyser.connect(ctx.destination);
		this.input = input;
		this.dry = dry;
		this.wet = wet;
		this.master = master;
		this.analyser = analyser;
		this.bands = filters;
		this.bass = bass;
		this.exciter = exciter;
		this.punch = punch;
		this.makeup = makeup;
		this.side = side;
		this.send = send;
		this.feedbackL = feedbackL;
		this.feedbackR = feedbackR;
	}
	push(snapshot) {
		const ctx = this.ctx;
		if (!ctx || !this.master || !this.dry || !this.wet || !this.bass || !this.exciter || !this.punch || !this.makeup || !this.side || !this.send || !this.feedbackL || !this.feedbackR) return;
		const now = ctx.currentTime;
		const tau = .02;
		this.ensureChain(snapshot.freqs, snapshot.q);
		snapshot.bands.forEach((gain, index) => {
			this.bands[index]?.gain.setTargetAtTime(gain, now, tau);
		});
		for (let index = snapshot.bands.length; index < this.bands.length; index++) this.bands[index]?.gain.setTargetAtTime(0, now, tau);
		const bassDb = snapshot.effects.bass / 100 * 10;
		this.bass.gain.setTargetAtTime(bassDb, now, tau);
		this.exciter.gain.setTargetAtTime(snapshot.effects.clarity / 100 * .42, now, tau);
		const punch = snapshot.effects.punch / 100;
		this.punch.threshold.setTargetAtTime(-6 - punch * 22, now, tau);
		this.punch.ratio.setTargetAtTime(1 + punch * 4, now, tau);
		this.punch.attack.setTargetAtTime(.01 - punch * .006, now, tau);
		this.makeup.gain.setTargetAtTime(1 + punch * .9, now, tau);
		this.side.gain.setTargetAtTime(1 + snapshot.effects.width / 100 * 1.35, now, tau);
		const room = snapshot.effects.ambience / 100;
		this.send.gain.setTargetAtTime(room * .42, now, tau);
		const fb = room * .38;
		this.feedbackL.gain.setTargetAtTime(fb, now, tau);
		this.feedbackR.gain.setTargetAtTime(fb, now, tau);
		const hear = snapshot.power && !snapshot.bypass;
		this.dry.gain.setTargetAtTime(hear ? 0 : 1, now, .012);
		this.wet.gain.setTargetAtTime(hear ? 1 : 0, now, .012);
		this.master.gain.setTargetAtTime(snapshot.volume / 100, now, tau);
	}
	ensureChain(freqs, q) {
		if (!this.ctx || !this.input || !this.bass || freqs.length === 0) return;
		if (this.chainQ === q && this.chainFreqs.length === freqs.length && this.chainFreqs.every((freq, index) => freq === freqs[index])) return;
		if (this.bands[0]) {
			try {
				this.input.disconnect(this.bands[0]);
			} catch {}
			try {
				this.bands[this.bands.length - 1]?.disconnect(this.bass);
			} catch {}
			for (const filter of this.bands) filter.disconnect();
		}
		const filters = freqs.map((freq) => {
			const filter = this.ctx.createBiquadFilter();
			filter.type = "peaking";
			filter.frequency.value = freq;
			filter.Q.value = q;
			filter.gain.value = 0;
			return filter;
		});
		filters.reduce((prev, next) => {
			prev.connect(next);
			return next;
		});
		this.input.connect(filters[0]);
		filters[filters.length - 1].connect(this.bass);
		this.bands = filters;
		this.chainFreqs = freqs.slice();
		this.chainQ = q;
	}
};
var engine = null;
function getEngine() {
	if (!engine) engine = new SonaraEngine();
	return engine;
}
function peaking(fs, f0, q, gainDb) {
	const A = 10 ** (gainDb / 40);
	const w0 = 2 * Math.PI * f0 / fs;
	const cos = Math.cos(w0);
	const alpha = Math.sin(w0) / (2 * q);
	const b0 = 1 + alpha * A;
	const b1 = -2 * cos;
	const b2 = 1 - alpha * A;
	const a0 = 1 + alpha / A;
	const a1 = -2 * cos;
	const a2 = 1 - alpha / A;
	return {
		b0: b0 / a0,
		b1: b1 / a0,
		b2: b2 / a0,
		a1: a1 / a0,
		a2: a2 / a0
	};
}
function lowshelf(fs, f0, gainDb) {
	const A = 10 ** (gainDb / 40);
	const w0 = 2 * Math.PI * f0 / fs;
	const cos = Math.cos(w0);
	const alpha = Math.sin(w0) / 1.414;
	const two = 2 * Math.sqrt(A) * alpha;
	const b0 = A * (A + 1 - (A - 1) * cos + two);
	const b1 = 2 * A * (A - 1 - (A + 1) * cos);
	const b2 = A * (A + 1 - (A - 1) * cos - two);
	const a0 = A + 1 + (A - 1) * cos + two;
	const a1 = -2 * (A - 1 + (A + 1) * cos);
	const a2 = A + 1 + (A - 1) * cos - two;
	return {
		b0: b0 / a0,
		b1: b1 / a0,
		b2: b2 / a0,
		a1: a1 / a0,
		a2: a2 / a0
	};
}
function magnitude(c, freq, fs) {
	const w = 2 * Math.PI * freq / fs;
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
/** Combined EQ + bass shelf, in dB, at each frequency. */
function responseDb(freqs, bands, centers, q, bass, fs = 48e3) {
	const filters = centers.map((f0, i) => peaking(fs, f0, q, bands[i] ?? 0));
	const shelf = lowshelf(fs, 80, bass / 100 * 10);
	return freqs.map((freq) => {
		let mag = magnitude(shelf, freq, fs);
		for (const filter of filters) mag *= magnitude(filter, freq, fs);
		return 20 * Math.log10(Math.max(mag, 1e-6));
	});
}
var POINTS = 96;
var BARS = 48;
var GRID_DB = [
	-12,
	-6,
	0,
	6,
	12
];
var GRID_HZ = [
	100,
	1e3,
	1e4
];
function xOf(freq, width) {
	const min = Math.log(24);
	const max = Math.log(2e4);
	return (Math.log(freq) - min) / (max - min) * width;
}
function yOf(db, height) {
	return (12 - Math.min(12, Math.max(-12, db))) / 24 * height;
}
function Stage({ bands, centers, q, bass, live }) {
	const svgRef = (0, import_react.useRef)(null);
	const pathRef = (0, import_react.useRef)(null);
	const barsRef = (0, import_react.useRef)([]);
	const bandsRef = (0, import_react.useRef)(bands);
	const centersRef = (0, import_react.useRef)(centers);
	const qRef = (0, import_react.useRef)(q);
	const bassRef = (0, import_react.useRef)(bass);
	const liveRef = (0, import_react.useRef)(live);
	bandsRef.current = bands;
	centersRef.current = centers;
	qRef.current = q;
	bassRef.current = bass;
	liveRef.current = live;
	(0, import_react.useEffect)(() => {
		const bins = /* @__PURE__ */ new Uint8Array(1024);
		let frame = 0;
		const draw = () => {
			const svg = svgRef.current;
			const path = pathRef.current;
			if (svg && path) {
				const width = svg.clientWidth || 320;
				const height = svg.clientHeight || 176;
				svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
				const freqs = Array.from({ length: POINTS }, (_, i) => 24 * (2e4 / 24) ** (i / 95));
				const curve = responseDb(freqs, bandsRef.current, centersRef.current, qRef.current, bassRef.current);
				path.setAttribute("d", curve.map((db, i) => {
					const x = xOf(freqs[i] ?? 24, width);
					const y = yOf(db, height);
					return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
				}).join(" "));
				const analyser = liveRef.current ? getEngine().analyserNode : null;
				const nyquist = analyser ? analyser.context.sampleRate / 2 : 1;
				if (analyser) analyser.getByteFrequencyData(bins);
				for (let i = 0; i < BARS; i++) {
					const rect = barsRef.current[i];
					if (!rect) continue;
					const f1 = 24 * (2e4 / 24) ** (i / BARS);
					const f2 = 24 * (2e4 / 24) ** ((i + 1) / BARS);
					const x = xOf(f1, width);
					const w = Math.max(1.5, xOf(f2, width) - x - 1);
					let y = height;
					if (analyser) {
						const i1 = Math.max(1, Math.floor(f1 / nyquist * (bins.length - 1)));
						const i2 = Math.min(bins.length - 1, Math.ceil(f2 / nyquist * (bins.length - 1)));
						let peak = 0;
						for (let b = i1; b <= i2; b++) peak = Math.max(peak, bins[b] ?? 0);
						const db = analyser.minDecibels + peak / 255 * (analyser.maxDecibels - analyser.minDecibels);
						y = yOf(Math.min(12, db + 6), height);
					}
					rect.setAttribute("x", x.toFixed(1));
					rect.setAttribute("y", y.toFixed(1));
					rect.setAttribute("width", w.toFixed(1));
					rect.setAttribute("height", Math.max(0, height - y).toFixed(1));
				}
				svg.querySelectorAll("[data-grid='h']").forEach((node, index) => {
					const y = yOf(GRID_DB[index] ?? 0, height);
					node.setAttribute("y1", String(y));
					node.setAttribute("y2", String(y));
					node.setAttribute("x2", String(width));
				});
				svg.querySelectorAll("[data-grid='v']").forEach((node, index) => {
					const x = xOf(GRID_HZ[index] ?? 1e3, width);
					node.setAttribute("x1", String(x));
					node.setAttribute("x2", String(x));
					node.setAttribute("y2", String(height));
				});
				const zero = svg.querySelector("[data-zero]");
				if (zero) zero.setAttribute("y", String(yOf(0, height) - 6));
				const low = svg.querySelector("[data-low]");
				if (low) low.setAttribute("y", String(height - 8));
			}
			frame = requestAnimationFrame(draw);
		};
		frame = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(frame);
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		ref: svgRef,
		className: "h-full w-full",
		role: "img",
		"aria-label": "Frequency response",
		children: [
			GRID_DB.map((db) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", {
				"data-grid": "h",
				stroke: "rgba(242,239,233,0.08)",
				strokeWidth: "1",
				x1: "0",
				y1: "0",
				x2: "0",
				y2: "0"
			}, db)),
			GRID_HZ.map((hz) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", {
				"data-grid": "v",
				stroke: "rgba(242,239,233,0.08)",
				strokeWidth: "1",
				x1: "0",
				y1: "0",
				x2: "0",
				y2: "0"
			}, hz)),
			Array.from({ length: BARS }, (_, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				ref: (node) => {
					barsRef.current[i] = node;
				},
				fill: "rgba(232,160,74,0.18)"
			}, i)),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				ref: pathRef,
				fill: "none",
				stroke: "#e8a04a",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
				x: "8",
				y: "16",
				fill: "#9a9488",
				fontSize: "11",
				fontFamily: "IBM Plex Mono, ui-monospace, monospace",
				children: "+12"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
				"data-zero": "",
				x: "8",
				y: "20",
				fill: "#9a9488",
				fontSize: "11",
				fontFamily: "IBM Plex Mono, ui-monospace, monospace",
				children: "0"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
				"data-low": "",
				x: "8",
				y: "32",
				fill: "#9a9488",
				fontSize: "11",
				fontFamily: "IBM Plex Mono, ui-monospace, monospace",
				children: "−12"
			})
		]
	});
}
var memoryStorage = {
	getItem: () => null,
	setItem: () => {},
	removeItem: () => {}
};
function matches(effects, preset) {
	return Object.keys(preset.effects).every((key) => preset.effects[key] === effects[key]);
}
function resolvePreset(bands, effects, presetId, custom, bandCount) {
	const current = BUILTIN_PRESETS.find((item) => item.id === presetId) ?? custom.find((item) => item.id === presetId);
	if (!current || !matches(effects, current)) return "custom";
	return fitBands(current, bandCount).every((value, index) => value === bands[index]) ? current.id : "custom";
}
var useEqStore = create()(persist((set, get) => ({
	bands: [...BUILTIN_PRESETS[1]?.bands ?? [
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0
	]],
	bandCount: 10,
	effects: { ...BUILTIN_PRESETS[1]?.effects ?? ZERO_EFFECTS },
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
		set({
			bands,
			presetId: resolvePreset(bands, get().effects, get().presetId, get().custom, get().bandCount)
		});
	},
	setEffect: (key, value) => {
		const effects = {
			...get().effects,
			[key]: clampEffect(value)
		};
		set({
			effects,
			presetId: resolvePreset(get().bands, effects, get().presetId, get().custom, get().bandCount)
		});
	},
	setPower: (power) => set({ power }),
	setVolume: (volume) => set({ volume: Math.min(100, Math.max(0, Math.round(volume))) }),
	setBandCount: (bandCount) => {
		if (bandCount === get().bandCount) return;
		const current = BUILTIN_PRESETS.find((item) => item.id === get().presetId) ?? get().custom.find((item) => item.id === get().presetId);
		set({
			bandCount,
			bands: current && current.id !== "custom" ? fitBands(current, bandCount) : resampleGains(freqsFor(get().bandCount), get().bands, freqsFor(bandCount))
		});
	},
	applyPreset: (id) => {
		const preset = BUILTIN_PRESETS.find((item) => item.id === id) ?? get().custom.find((item) => item.id === id);
		if (!preset) return;
		set({
			bands: fitBands(preset, get().bandCount),
			effects: { ...preset.effects },
			presetId: preset.id,
			message: `${preset.name} is on the mixer.`
		});
	},
	saveCustom: (name) => {
		const trimmed = name.trim().slice(0, 28);
		if (!trimmed) return;
		const profile = {
			id: `mine-${Date.now()}`,
			name: trimmed,
			bands: get().bands.slice(),
			bandCount: get().bandCount,
			effects: { ...get().effects }
		};
		set({
			custom: [profile, ...get().custom].slice(0, 12),
			presetId: profile.id
		});
	},
	deleteCustom: (id) => {
		set({
			custom: get().custom.filter((item) => item.id !== id),
			presetId: get().presetId === id ? "custom" : get().presetId
		});
	},
	resetBands: () => {
		const bands = freqsFor(get().bandCount).map(() => 0);
		set({
			bands,
			presetId: resolvePreset(bands, get().effects, "flat", get().custom, get().bandCount)
		});
	},
	setTransport: (source, fileName, message) => set({
		source,
		fileName: fileName ?? get().fileName,
		message: message ?? get().message
	})
}), {
	name: "soundnote-eq",
	skipHydration: true,
	storage: createJSONStorage(() => typeof window === "undefined" ? memoryStorage : localStorage),
	partialize: (state) => ({
		bands: state.bands,
		bandCount: state.bandCount,
		effects: state.effects,
		power: state.power,
		volume: state.volume,
		presetId: state.presetId,
		custom: state.custom
	})
}));
var EFFECTS = [
	{
		key: "clarity",
		label: "Clarity",
		hint: "Air and consonants"
	},
	{
		key: "ambience",
		label: "Ambience",
		hint: "Short room"
	},
	{
		key: "punch",
		label: "Punch",
		hint: "Density without clip"
	},
	{
		key: "width",
		label: "Width",
		hint: "Stereo, center stays"
	},
	{
		key: "bass",
		label: "Bass",
		hint: "Shelf under 80 Hz"
	}
];
function Console() {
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
	const [bypass, setBypass] = (0, import_react.useState)(false);
	const [naming, setNaming] = (0, import_react.useState)(false);
	const [draft, setDraft] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const fileRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		useEqStore.persist.rehydrate();
	}, []);
	(0, import_react.useEffect)(() => {
		getEngine().apply({
			bands,
			freqs: freqsFor(bandCount),
			q: qFor(bandCount),
			effects,
			power,
			volume,
			bypass
		});
	}, [
		bands,
		effects,
		power,
		volume,
		bypass,
		bandCount
	]);
	async function run(task, next) {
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
	const playing = source === "demo" || source === "file" || source === "mic";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex flex-wrap items-center gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "grid size-8 place-items-center rounded-lg bg-accent text-bg",
								"aria-hidden": true,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Speaker, { className: "size-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "text-xl font-semibold tracking-tight",
								children: "SoundNote"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-sm text-muted",
							children: "10 or 31 band system equalizer for Android. Hear it here first."
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-pressed": !power || bypass,
						onPointerDown: () => setBypass(true),
						onPointerUp: () => setBypass(false),
						onPointerLeave: () => setBypass(false),
						onKeyDown: (event) => {
							if (event.key === " " || event.key === "Enter") setBypass(true);
						},
						onKeyUp: (event) => {
							if (event.key === " " || event.key === "Enter") setBypass(false);
						},
						className: "h-11 rounded-full border border-border bg-surface px-4 text-sm text-fg",
						children: bypass ? "Hearing original" : "Hold for original"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						"aria-pressed": power,
						onClick: () => setPower(!power),
						className: `inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ${power ? "bg-accent text-bg" : "bg-surface text-fg"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, { className: "size-4" }), power ? "On" : "Bypassed"]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "overflow-hidden rounded-2xl border border-border bg-surface",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-3 px-4 pt-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs tracking-wide text-muted uppercase",
						children: "Response"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "truncate text-sm text-fg",
						children: bypass || !power ? "Bypassed" : message
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "h-44 sm:h-56",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stage, {
						bands,
						centers: freqsFor(bandCount),
						q: qFor(bandCount),
						bass: effects.bass,
						live: playing && power && !bypass
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "flex gap-2 overflow-x-auto pb-1",
				"aria-label": "Presets",
				children: [
					BUILTIN_PRESETS.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-pressed": presetId === preset.id,
						onClick: () => applyPreset(preset.id),
						className: `h-10 shrink-0 rounded-full px-3.5 text-sm ${presetId === preset.id ? "bg-accent text-bg" : "border border-border bg-surface text-fg"}`,
						children: preset.name
					}, preset.id)),
					custom.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "inline-flex shrink-0 items-center",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-pressed": presetId === preset.id,
							onClick: () => applyPreset(preset.id),
							className: `h-10 rounded-l-full px-3.5 text-sm ${presetId === preset.id ? "bg-accent text-bg" : "border border-border bg-surface text-fg"}`,
							children: preset.name
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": `Delete ${preset.name}`,
							onClick: () => deleteCustom(preset.id),
							className: "grid h-10 w-9 place-items-center rounded-r-full border border-l-0 border-border bg-surface text-muted",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "size-3.5" })
						})]
					}, preset.id)),
					presetId === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "inline-flex h-10 shrink-0 items-center rounded-full border border-border px-3 text-sm text-muted",
						children: "Custom"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "flex flex-col gap-4 lg:flex-row",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 flex-1 rounded-2xl border border-border bg-surface p-3 sm:p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mb-3 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm font-medium",
								children: "Equalizer"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex rounded-full border border-border p-0.5",
									role: "group",
									"aria-label": "Band count",
									children: [10, 31].map((count) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										"aria-pressed": bandCount === count,
										onClick: () => setBandCount(count),
										className: `h-9 rounded-full px-3 text-sm ${bandCount === count ? "bg-accent text-bg" : "text-muted"}`,
										children: count
									}, count))
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: resetBands,
									className: "inline-flex h-9 items-center gap-1.5 text-sm text-muted",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "size-3.5" }), "Flat bands"]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: bandCount === 10 ? "grid grid-cols-10 gap-1" : "flex gap-1 overflow-x-auto pb-2",
							children: (bandCount === 31 ? freqsFor(31) : BANDS).map((hz, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: bandCount === 31 ? "w-10 shrink-0" : "min-w-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fader, {
									label: formatHz(hz),
									value: bands[index] ?? 0,
									onChange: (value) => setBand(index, value)
								})
							}, hz))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-3 text-xs text-muted",
							children: bandCount === 31 ? "31 bands, one-third octave, ±12 dB. Scroll sideways. Double-tap a fader to zero it." : "10 bands, ±12 dB. Double-tap a fader to zero it. Switch to 31 for the fine grid."
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex w-full flex-col gap-4 rounded-2xl border border-border bg-surface p-4 lg:w-72",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-sm font-medium",
							children: "Effects"
						}),
						EFFECTS.map((effect) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-baseline justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-sm",
										children: effect.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-xs text-accent tabular-nums",
										children: effects[effect.key]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "range",
									min: 0,
									max: 100,
									value: effects[effect.key],
									"aria-label": effect.label,
									onChange: (event) => setEffect(effect.key, Number(event.target.value)),
									className: "mt-2 h-11 w-full accent-accent"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-muted",
									children: effect.hint
								})
							]
						}, effect.key)),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "mt-auto block border-t border-border pt-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-baseline justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-sm",
									children: "Level"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-xs text-muted tabular-nums",
									children: volume
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: 0,
								max: 100,
								value: volume,
								"aria-label": "Level",
								onChange: (event) => setVolume(Number(event.target.value)),
								className: "mt-2 h-11 w-full accent-accent"
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-2xl border border-dashed border-border bg-surface p-4",
				onDragOver: (event) => event.preventDefault(),
				onDrop: (event) => {
					event.preventDefault();
					const file = event.dataTransfer.files[0];
					if (file) loadFile(file);
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: () => {
									if (source === "demo") {
										getEngine().stop();
										setTransport("idle", "", "Loop stopped.");
										return;
									}
									run(() => getEngine().playDemo(), () => setTransport("demo", "", "Playing the built-in loop through the mixer."));
								},
								className: "inline-flex h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-bg",
								children: [source === "demo" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: "size-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "size-4" }), source === "demo" ? "Stop loop" : "Play loop"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: () => fileRef.current?.click(),
								className: "inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "size-4" }), fileName || "Your track"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: () => {
									if (source === "mic") {
										getEngine().stop();
										setTransport("idle", "", "Microphone off.");
										return;
									}
									run(() => getEngine().playMic(), () => setTransport("mic", "", "Microphone is live. Use headphones so the room does not feed back."));
								},
								className: `inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm ${source === "mic" ? "border-accent text-accent" : "border-border"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "size-4" }), source === "mic" ? "Mic on" : "Mic"]
							}),
							naming ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								className: "flex h-11 items-center gap-2",
								onSubmit: (event) => {
									event.preventDefault();
									saveCustom(draft);
									setDraft("");
									setNaming(false);
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									autoFocus: true,
									value: draft,
									onChange: (event) => setDraft(event.target.value),
									placeholder: "Preset name",
									"aria-label": "Preset name",
									className: "h-11 w-36 rounded-full border border-border bg-bg px-3 text-sm outline-none focus:border-accent"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									className: "h-11 rounded-full bg-fg px-3 text-sm text-bg",
									children: "Save"
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setNaming(true),
								className: "inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "size-4" }), "Save preset"]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: fileRef,
						type: "file",
						accept: "audio/*",
						className: "sr-only",
						onChange: (event) => {
							const file = event.target.files?.[0];
							if (file) loadFile(file);
							event.target.value = "";
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-sm text-muted",
						children: "Drop a song anywhere on this panel. The browser mix is only for what you play here."
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:flex-row",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bluetooth, { className: "size-4 text-accent" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-base font-medium",
							children: "Install on Android"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-sm leading-relaxed text-muted",
						children: "The APK is the system equalizer. It stays in a notification and inserts the same 10 or 31 band mixer, plus bass, clarity, width, and a limiter, on speaker, wired, and Bluetooth output — including other apps."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
						className: "mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-fg",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Download SoundNote and open the file." }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "If Android asks, allow install from this source." }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Turn it on and leave the notification up. That is the mixer staying attached." }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Play anything. Reconnect Bluetooth after the first enable so the route picks up the effect." })
						]
					})
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-1 flex-col justify-between gap-3 rounded-xl bg-bg p-4 lg:max-w-sm",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm leading-relaxed text-muted",
						children: "Some phones send Bluetooth audio straight to the headset chip and skip every app’s EQ. If a headset ignores SoundNote, turn on Developer options, then Disable Bluetooth A2DP hardware offload, and reconnect. After that, Bluetooth goes through the same mixer as the speaker."
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: "/soundnote.apk",
						download: "SoundNote.apk",
						className: "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-bg",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "size-4" }), "Download SoundNote APK"]
					})]
				})]
			})
		]
	});
	async function loadFile(file) {
		await run(() => getEngine().playFile(file), () => setTransport("file", file.name, `Playing ${file.name}.`));
	}
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Console, {});
}
export { Home as component };
