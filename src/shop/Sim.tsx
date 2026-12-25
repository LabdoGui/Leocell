import type { Plan } from "@/lib/plans";

/** Chip desenhado, com os GB no lugar do nome: a mesma ideia da tela dos aparelhos. */
export function Sim({ gb, tier }: { gb: number; tier: Plan["tier"] }) {
  const shape = "M16 0H80q6 0 10 4l26 26q4 4 4 10v100a16 16 0 0 1-16 16H16A16 16 0 0 1 0 140V16A16 16 0 0 1 16 0Z";
  return (
    <svg viewBox="0 0 120 160" className="device sim" data-tier={tier} aria-hidden>
      <path className="d-lip" d={shape} transform="translate(0 4)" />
      <path className="d-frame" d={shape} />
      <path className="d-screen" d={shape} transform="translate(3 3) scale(.95 .9615)" />
      <rect className="s-plate" x="14" y="16" width="50" height="40" rx="9" />
      <path className="s-lines" d="M14 29.3h16v13.4h-16M64 29.3h-16v13.4h16M30 29.3 34 16M30 42.7 34 56M48 29.3 44 16M48 42.7 44 56" />
      <text className="d-glyph" x="60" y="122" fontSize="74" textAnchor="middle">
        {gb}
      </text>
      <text className="d-sub" x="60" y="143" fontSize="17" textAnchor="middle">
        GB
      </text>
    </svg>
  );
}
