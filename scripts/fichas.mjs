// A partir de public/fichas.json gera a migração das fichas e o relatório docs/fichas-tecnicas.md: npm run fichas
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ resolve: (path, context, next) => next(/^\.\/[\w-]+$/.test(path) ? `${path}.ts` : path, context) });
const { starting } = await import("../src/lib/product.ts");
const { labels } = await import("../src/lib/specs.ts");
const root = new URL("../", import.meta.url);
const text = readFileSync(new URL("public/fichas.json", root), "utf8").trim();
const list = JSON.parse(text);

writeFileSync(
  new URL("supabase/migrations/20261224120100_fichas.sql", root),
  `-- Fichas de fábrica verificadas, geradas de public/fichas.json por scripts/fichas.mjs.
-- Repetir é seguro: só entra o que falta; valor já existente não é trocado.
select private.load_models($fichas$${text}$fichas$);
`,
);

const extra = { ram: "RAM física", codes: "Código do fabricante", configs: "Cor × capacidade confirmada", capacities: "Capacidades" };
const name = (k) => labels[k] ?? extra[k] ?? k;
const brands = [...new Set(list.map((m) => m.brand))];
const count = (m) => ({ ok: Object.keys(m.specs).length, missing: Object.keys(m.pending).length });
const lines = [
  "# Fichas técnicas: cobertura e pendências",
  "",
  "Gerado por `npm run fichas` a partir de `public/fichas.json`. Só entra o que a fonte do fabricante publica.",
  "Campo sem fonte fica ausente e aparece aqui como pendente: nunca vira zero nem “não possui”.",
  "",
  "## Por marca (modelos do catálogo)",
  "",
  "| Marca | Modelos | Campos confirmados | Campos pendentes | Cobertura |",
  "| --- | --- | --- | --- | --- |",
];
for (const b of brands) {
  const ms = list.filter((m) => m.catalog && m.brand === b).map(count);
  const ok = ms.reduce((t, m) => t + m.ok, 0);
  const missing = ms.reduce((t, m) => t + m.missing, 0);
  lines.push(`| ${b} | ${ms.length} | ${ok} | ${missing} | ${Math.round((100 * ok) / (ok + missing))}% |`);
}
const sources = new Map();
for (const m of list) for (const s of m.sources) sources.set(s.name, (sources.get(s.name) ?? 0) + 1);
lines.push("", "## Fontes consultadas", "", ...[...sources].map(([n, q]) => `- ${n}: ${q} ${q === 1 ? "modelo" : "modelos"}`));
lines.push("", "A data de cada consulta e o endereço estão no campo `sources` de cada modelo.", "");

// os campos curtos que a vitrine já mostrava, comparados com a ficha
const diffs = [];
for (const p of starting.filter((p) => p.kind === "phone")) {
  const m = list.find((m) => m.id === p.id);
  if (!m) continue;
  if (m.specs.inches && p.inches && m.specs.inches !== p.inches) diffs.push([p, "Tela", `${p.inches}″`, `${m.specs.inches}″`]);
  if (m.specs.mah && p.mah && m.specs.mah !== p.mah) diffs.push([p, "Bateria", `${p.mah} mAh`, `${m.specs.mah} mAh`]);
  const mp = m.specs.rear && Math.max(...[...m.specs.rear.matchAll(/(\d+)\s*MP/g)].map((x) => +x[1]));
  if (mp > 0 && p.mp && mp !== p.mp) diffs.push([p, "Câmera", `${p.mp} MP`, `${mp} MP`]);
  if (m.specs.network && p.net && !m.specs.network.includes(p.net)) diffs.push([p, "Rede", p.net, m.specs.network]);
  for (const v of p.variants)
    if (m.capacities.length && !m.capacities.includes(v.gb)) diffs.push([p, "Capacidade", `${v.gb} GB à venda`, `fonte lista ${m.capacities.join(", ")} GB`]);
}
lines.push("## Diferenças entre o catálogo atual e a ficha", "", "O site continua com o valor atual até a loja conferir.", "");
if (diffs.length)
  lines.push(
    "| Produto | Campo | No catálogo | Na ficha |",
    "| --- | --- | --- | --- |",
    ...diffs.map(([p, f, a, b]) => `| ${p.name}${p.used ? " (seminovo)" : ""} | ${f} | ${a} | ${b} |`),
  );
else lines.push("Nenhuma.");

for (const b of brands) {
  lines.push("", `## ${b}`, "");
  for (const m of list.filter((m) => m.brand === b)) {
    const { ok, missing } = count(m);
    lines.push(`### ${m.name}${m.catalog ? "" : " (fora do catálogo, só para preenchimento)"}`, "");
    lines.push(
      `Região ${m.region} · ${ok} campos confirmados, ${missing} pendentes · ${m.configs.length} ${m.configs.length === 1 ? "combinação" : "combinações"} de memória e cor confirmadas`,
      "",
    );
    if (m.note) lines.push(`> ${m.note}`, "");
    // o mesmo motivo para vários campos vira uma linha só
    const why = new Map();
    for (const [k, v] of Object.entries(m.pending)) why.set(v, [...(why.get(v) ?? []), name(k)]);
    for (const [v, ks] of why) lines.push(`- **${ks.join(", ")}**: ${v}`);
    lines.push("");
  }
}
mkdirSync(new URL("docs/", root), { recursive: true });
writeFileSync(
  new URL("docs/fichas-tecnicas.md", root),
  lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim() + "\n",
);
console.log(`${list.length} fichas; ${diffs.length} diferenças com o catálogo`);
