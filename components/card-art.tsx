import type { CSSProperties } from "react";

/*
 * Procedural card artwork — deterministic per card index/seed.
 * Warm ember palette with occasional cool accents, matching the
 * site's graded-media look (scanlines + vignette applied via .wk-art__grade).
 */

const PALETTES = [
  ["#ff6a2e", "#9e2f1c", "#ffd9a8"],
  ["#ff9a5c", "#7a2417", "#ffb98a"],
  ["#22e7ff", "#0d3a44", "#bff4ff"],
  ["#ffb46e", "#5c1c12", "#ffe3c4"],
  ["#ff6a2e", "#401610", "#f6f2ef"],
];

type Motif = "ring" | "waves" | "grid" | "stack" | "orbit" | "beam" | "bloom" | "field";

const MOTIFS: Motif[] = ["ring", "waves", "grid", "stack", "orbit", "beam", "bloom", "field"];

function motifFor(i: number): Motif {
  return MOTIFS[i % MOTIFS.length];
}

function Motif({ kind, a, b, c }: { kind: Motif; a: string; b: string; c: string }) {
  switch (kind) {
    case "ring":
      return (
        <g>
          {[70, 54, 38, 22].map((r, i) => (
            <circle key={r} cx="160" cy="120" r={r} fill="none" stroke={i % 2 ? b : a} strokeWidth={i === 0 ? 1.6 : 0.8} opacity={0.9 - i * 0.18} />
          ))}
          <circle cx="160" cy="120" r="7" fill={a} />
        </g>
      );
    case "waves":
      return (
        <g fill="none" stroke={a} strokeWidth="1.2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M -10 ${78 + i * 18} C 60 ${58 + i * 18}, 130 ${98 + i * 18}, 330 ${68 + i * 18}`} stroke={i % 3 === 2 ? c : a} opacity={0.55 - i * 0.06} />
          ))}
        </g>
      );
    case "grid":
      return (
        <g stroke={b} strokeWidth="0.7" opacity="0.9">
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`v${i}`} x1={40 + i * 30} y1="30" x2={20 + i * 30} y2="210" />
          ))}
          {Array.from({ length: 7 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={40 + i * 28} x2="320" y2={30 + i * 28} stroke={i === 3 ? a : b} />
          ))}
          <rect x="130" y="86" width="60" height="60" fill="none" stroke={a} strokeWidth="1.6" />
        </g>
      );
    case "stack":
      return (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={120 - i * 14} y={150 - i * 22} width={80 + i * 28} height={16} rx="3" fill="none" stroke={i % 2 ? b : a} strokeWidth="1.1" opacity={0.85 - i * 0.12} />
          ))}
          <rect x="120" y="150" width="80" height="16" rx="3" fill={a} opacity="0.85" />
        </g>
      );
    case "orbit":
      return (
        <g>
          <ellipse cx="160" cy="120" rx="120" ry="44" fill="none" stroke={b} strokeWidth="1" />
          <ellipse cx="160" cy="120" rx="86" ry="80" fill="none" stroke={a} strokeWidth="0.8" opacity="0.8" />
          <circle cx="160" cy="120" r="10" fill={a} />
          <circle cx="266" cy="102" r="4" fill={c} />
          <circle cx="88" cy="156" r="3" fill={c} opacity="0.7" />
        </g>
      );
    case "beam":
      return (
        <g>
          <polygon points="160,20 118,220 202,220" fill={b} opacity="0.5" />
          <polygon points="160,44 132,220 188,220" fill={a} opacity="0.35" />
          <line x1="160" y1="20" x2="160" y2="220" stroke={c} strokeWidth="1.4" opacity="0.8" />
          {[60, 100, 140, 180].map((y) => (
            <line key={y} x1="96" y1={y} x2="224" y2={y} stroke={b} strokeWidth="0.6" opacity="0.6" />
          ))}
        </g>
      );
    case "bloom":
      return (
        <g>
          {Array.from({ length: 12 }, (_, i) => {
            const ang = (i * 30 * Math.PI) / 180;
            return (
              <ellipse key={i} cx={160 + Math.cos(ang) * 46} cy={120 + Math.sin(ang) * 46} rx="34" ry="12" fill="none" stroke={i % 3 === 1 ? c : a} strokeWidth="0.9" opacity="0.55" transform={`rotate(${i * 30} ${160 + Math.cos(ang) * 46} ${120 + Math.sin(ang) * 46})`} />
            );
          })}
          <circle cx="160" cy="120" r="8" fill={a} />
        </g>
      );
    case "field":
      return (
        <g>
          {Array.from({ length: 26 }, (_, i) => {
            const x = 24 + ((i * 83) % 280);
            const y = 30 + ((i * 137) % 180);
            const r = 1 + ((i * 29) % 3);
            return <circle key={i} cx={x} cy={y} r={r} fill={i % 7 === 0 ? c : a} opacity={0.4 + (i % 4) * 0.15} />;
          })}
          <path d="M 20 190 L 90 130 L 150 160 L 230 90 L 300 120" fill="none" stroke={a} strokeWidth="1.4" opacity="0.8" />
        </g>
      );
  }
}

export default function CardArt({ index, seed }: { index: number; seed: string }) {
  const pal = PALETTES[index % PALETTES.length];
  const kind = motifFor(index);
  const style: CSSProperties = { ["--seed" as string]: String(seed) };
  return (
    <svg
      className="wk-art"
      viewBox="0 0 320 240"
      preserveAspectRatio="xMidYMid slice"
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`glow-${index}`} cx="32%" cy="14%" r="90%">
          <stop offset="0%" stopColor={pal[0]} stopOpacity="0.28" />
          <stop offset="45%" stopColor={pal[1]} stopOpacity="0.14" />
          <stop offset="100%" stopColor="#0a0a0c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="240" fill="#0d0c10" />
      <rect width="320" height="240" fill={`url(#glow-${index})`} />
      <Motif kind={kind} a={pal[0]} b={pal[1]} c={pal[2]} />
    </svg>
  );
}
