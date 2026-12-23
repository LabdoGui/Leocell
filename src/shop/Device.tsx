import type { Phone } from "@/lib/catalog";
import { folds } from "@/lib/catalog";

type Drawn = Pick<Phone, "glyph" | "sub" | "tier" | "inches"> & { fold?: boolean };
export const drawn = (p: Phone): Drawn => ({ glyph: p.glyph, sub: p.sub, tier: p.tier, inches: p.inches, fold: folds(p) });

/**
 * Desenho próprio, igual para todas as marcas: o nome do modelo ocupa a tela,
 * como o 5-3-6 no dobrável do estúdio. A altura segue as polegadas da tela.
 */
export function Device({ glyph, sub, tier, inches, fold, damage, className = "" }: Drawn & { damage?: "scratch" | "crack" | "dead"; className?: string }) {
  const chars = [...glyph];
  const top = 8;
  const room = 212 - top * 2 - (sub ? 24 : 0);
  const row = room / chars.length;
  const size = Math.min(122, (row / 0.7) * (chars.length > 2 ? 1.06 : 0.98));
  return (
    <svg viewBox="-3 0 106 214" className={`device ${className}`} data-tier={damage === "dead" ? "dead" : tier} style={{ "--in": inches } as React.CSSProperties} aria-hidden>
      <rect className="d-key" x="98" y="52" width="4.5" height="26" rx="2" />
      <rect className="d-key" x="-2.5" y="44" width="4.5" height="17" rx="2" />
      <rect className="d-key" x="-2.5" y="66" width="4.5" height="17" rx="2" />
      <rect className="d-lip" y="2" width="100" height="212" rx="18" />
      <rect className="d-frame" width="100" height="211" rx="18" />
      <rect className="d-screen" x="4" y="4" width="92" height="203" rx="14.5" />
      <g className="d-glyph" fontSize={size} textAnchor="middle">
        {chars.map((c, i) => (
          <text key={i} x="50" y={top + row * (i + 0.5) + size * 0.35}>
            {c}
          </text>
        ))}
      </g>
      {sub && (
        <text className="d-sub" x="50" y="196" fontSize={sub.length > 9 ? 12.5 : 15} textAnchor="middle">
          {sub}
        </text>
      )}
      {fold && <path className="d-fold" d="M0 106H100" />}
      {damage === "scratch" && <path className="d-scratch" d="M22 40 60 74M30 38 52 60M58 128 84 150M18 160 44 176" />}
      {damage === "crack" && (
        <path
          className="d-crack"
          d="M72 58 96 40M72 58 60 4M72 58 4 34M72 58 30 96 4 104M72 58 82 110 96 132M72 58 48 128 58 170 40 207M30 96 48 128 14 158 4 160M82 110 48 128M60 4 40 45M96 90 78 88"
        />
      )}
      <path className="d-shine" d="M4 60V18.5A14.5 14.5 0 0 1 18.5 4H62Z" />
    </svg>
  );
}
