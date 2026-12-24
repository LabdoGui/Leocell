/** letras do desenho do aparelho: "Galaxy A17 5G" vira A17 grande e 5G embaixo */
export function guess(name: string) {
  const words = name.trim().split(/\s+/);
  const i = words.findIndex((w) => /\d/.test(w));
  if (i < 0) return { glyph: (words.at(-1) ?? "").slice(0, 2).toUpperCase(), sub: "" };
  return {
    glyph: words[i].slice(0, 3).toUpperCase(),
    sub: words
      .slice(i + 1)
      .join(" ")
      .slice(0, 14),
  };
}
