import { useRef, useState } from "react";
import { formatDb } from "@/lib/audio/profiles";

const MIN = -12;
const MAX = 12;

function clamp(value: number) {
  return Math.min(MAX, Math.max(MIN, Math.round(value * 2) / 2));
}

export function Fader({
  value,
  label,
  onChange,
}: {
  value: number;
  label: string;
  onChange: (value: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  function fromClientY(clientY: number) {
    const el = track.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const span = rect.height || 1;
    const t = Math.min(1, Math.max(0, (clientY - rect.top) / span));
    onChange(clamp(MAX - t * (MAX - MIN)));
  }

  const top = ((MAX - value) / (MAX - MIN)) * 100;
  const zero = 50;
  const fillTop = Math.min(top, zero);
  const fillHeight = Math.abs(top - zero);

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={value}
        aria-valuetext={`${formatDb(value)} decibels`}
        aria-label={`${label} hertz`}
        className="relative h-28 w-full touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-36"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
          fromClientY(event.clientY);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) fromClientY(event.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onDoubleClick={() => onChange(0)}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowRight") {
            event.preventDefault();
            onChange(clamp(value + 0.5));
          } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
            event.preventDefault();
            onChange(clamp(value - 0.5));
          } else if (event.key === "PageUp") onChange(clamp(value + 3));
          else if (event.key === "PageDown") onChange(clamp(value - 3));
          else if (event.key === "Home") onChange(MIN);
          else if (event.key === "End") onChange(MAX);
        }}
      >
        <span className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-surface-2" />
        <span
          className="absolute left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-accent"
          style={{ top: `${fillTop}%`, height: `${fillHeight}%` }}
        />
        <span
          className="absolute left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent bg-fg shadow-sm"
          style={{ top: `${top}%` }}
        />
        {dragging ? (
          <span
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] text-bg"
            style={{ top: `calc(${top}% - 22px)` }}
          >
            {formatDb(value)}
          </span>
        ) : null}
      </div>
      <span className={`font-mono text-xs tabular-nums ${value === 0 ? "text-muted" : "text-accent"}`}>
        {formatDb(value)}
      </span>
      <span className="font-mono text-xs tracking-tight whitespace-nowrap text-muted">{label}</span>
    </div>
  );
}
