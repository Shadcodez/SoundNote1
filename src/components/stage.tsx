import { useEffect, useRef } from "react";
import { getEngine } from "@/lib/audio/engine";
import { responseDb } from "@/lib/audio/response";
import type { AutoProfile } from "@/lib/audio/autoeq";

const POINTS = 96;
const BARS = 48;
const GRID_DB = [-12, -6, 0, 6, 12];
const GRID_HZ = [100, 1000, 10000];

function xOf(freq: number, width: number) {
  const min = Math.log(24);
  const max = Math.log(20000);
  return ((Math.log(freq) - min) / (max - min)) * width;
}

function yOf(db: number, height: number) {
  const clamped = Math.min(12, Math.max(-12, db));
  return ((12 - clamped) / 24) * height;
}

export function Stage({
  bands,
  centers,
  q,
  bass,
  clarity,
  live,
  auto = null,
  loudPhon = null,
  faders = true,
  strength = 100,
  signature = "Reference",
}: {
  bands: number[];
  centers: number[];
  q: number;
  bass: number;
  clarity: number;
  live: boolean;
  auto?: AutoProfile | null;
  loudPhon?: number | null;
  faders?: boolean;
  strength?: number;
  signature?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const barsRef = useRef<Array<SVGRectElement | null>>([]);
  const bandsRef = useRef(bands);
  const centersRef = useRef(centers);
  const qRef = useRef(q);
  const bassRef = useRef(bass);
  const clarityRef = useRef(clarity);
  const autoRef = useRef(auto);
  const loudRef = useRef(loudPhon);
  const fadersRef = useRef(faders);
  const strengthRef = useRef(strength);
  const signatureRef = useRef(signature);
  const liveRef = useRef(live);
  bandsRef.current = bands;
  centersRef.current = centers;
  qRef.current = q;
  bassRef.current = bass;
  clarityRef.current = clarity;
  autoRef.current = auto;
  loudRef.current = loudPhon;
  fadersRef.current = faders;
  strengthRef.current = strength;
  signatureRef.current = signature;
  liveRef.current = live;

  useEffect(() => {
    const bins = new Uint8Array(1024);
    let frame = 0;

    const draw = () => {
      const svg = svgRef.current;
      const path = pathRef.current;
      if (svg && path) {
        const width = svg.clientWidth || 320;
        const height = svg.clientHeight || 176;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

        const freqs = Array.from({ length: POINTS }, (_, i) => 24 * (20000 / 24) ** (i / (POINTS - 1)));
        const curve = responseDb(
          freqs,
          bandsRef.current,
          centersRef.current,
          qRef.current,
          bassRef.current,
          clarityRef.current,
          48000,
          autoRef.current,
          loudRef.current,
          fadersRef.current,
          strengthRef.current,
          autoRef.current ? signatureRef.current : null,
        );
        path.setAttribute(
          "d",
          curve
            .map((db, i) => {
              const x = xOf(freqs[i] ?? 24, width);
              const y = yOf(db, height);
              return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(" "),
        );

        const analyser = liveRef.current ? getEngine().analyserNode : null;
        const nyquist = analyser ? analyser.context.sampleRate / 2 : 1;
        if (analyser) analyser.getByteFrequencyData(bins);
        for (let i = 0; i < BARS; i++) {
          const rect = barsRef.current[i];
          if (!rect) continue;
          const f1 = 24 * (20000 / 24) ** (i / BARS);
          const f2 = 24 * (20000 / 24) ** ((i + 1) / BARS);
          const x = xOf(f1, width);
          const w = Math.max(1.5, xOf(f2, width) - x - 1);
          let y = height;
          if (analyser) {
            const i1 = Math.max(1, Math.floor((f1 / nyquist) * (bins.length - 1)));
            const i2 = Math.min(bins.length - 1, Math.ceil((f2 / nyquist) * (bins.length - 1)));
            let peak = 0;
            for (let b = i1; b <= i2; b++) peak = Math.max(peak, bins[b] ?? 0);
            const db =
              analyser.minDecibels + (peak / 255) * (analyser.maxDecibels - analyser.minDecibels);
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
          const x = xOf(GRID_HZ[index] ?? 1000, width);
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

  return (
    <svg ref={svgRef} className="h-full w-full" role="img" aria-label="Frequency response">
      {GRID_DB.map((db) => (
        <line key={db} data-grid="h" stroke="rgba(242,239,233,0.08)" strokeWidth="1" x1="0" y1="0" x2="0" y2="0" />
      ))}
      {GRID_HZ.map((hz) => (
        <line key={hz} data-grid="v" stroke="rgba(242,239,233,0.08)" strokeWidth="1" x1="0" y1="0" x2="0" y2="0" />
      ))}
      {Array.from({ length: BARS }, (_, i) => (
        <rect
          key={i}
          ref={(node) => {
            barsRef.current[i] = node;
          }}
          fill="rgba(232,160,74,0.18)"
        />
      ))}
      <path ref={pathRef} fill="none" stroke="#e8a04a" strokeWidth="2" />
      <text x="8" y="16" fill="#9a9488" fontSize="11" fontFamily="IBM Plex Mono, ui-monospace, monospace">
        +12
      </text>
      <text data-zero="" x="8" y="20" fill="#9a9488" fontSize="11" fontFamily="IBM Plex Mono, ui-monospace, monospace">
        0
      </text>
      <text data-low="" x="8" y="32" fill="#9a9488" fontSize="11" fontFamily="IBM Plex Mono, ui-monospace, monospace">
        −12
      </text>
    </svg>
  );
}
