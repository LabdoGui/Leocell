import { useMemo } from "react";
import { encode } from "uqr";
import { site, whatsappUrl } from "@/lib/site";

/**
 * Com o endereço público do site, o código abre a ficha do produto.
 * Antes disso, abre a conversa da loja já com o nome do produto.
 */
export const qrTarget = (slug: string, name: string) => (site.url ? `${site.url}/catalogo#${slug}` : whatsappUrl(`Olá, LeoCell! Quero saber sobre: ${name}.`));

export function Qr({ value, label }: { value: string; label: string }) {
  const { size, d } = useMemo(() => {
    const { data, size } = encode(value, { ecc: "M", border: 2 });
    return { size, d: data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("") };
  }, [value]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="qr" role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#11130f" />
    </svg>
  );
}
