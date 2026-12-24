// A partir de public/fichas.json gera a migração das fichas novas e o relatório docs/fichas-tecnicas.md: npm run fichas
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ resolve: (path, context, next) => next(/^\.\/[\w-]+$/.test(path) ? `${path}.ts` : path, context) });
const { starting } = await import("../src/lib/product.ts");
const { labels } = await import("../src/lib/specs.ts");
const root = new URL("../", import.meta.url);
const text = readFileSync(new URL("public/fichas.json", root), "utf8").trim();
const list = JSON.parse(text);

/*
  As primeiras fichas já estão no banco da loja: aquele arquivo não muda mais.
  O que veio depois sai em outra migração, com os aparelhos que entraram no catálogo junto.
*/
const lote = "supabase/migrations/20261224180000_custo_beneficio.sql";
const sent = new Set(JSON.parse(readFileSync(new URL("supabase/migrations/20261224120100_fichas.sql", root), "utf8").match(/\$fichas\$([\s\S]*)\$fichas\$/)[1]).map((m) => m.id));
// prettier-ignore
const joined = [
  "galaxy-a26-5g", "galaxy-a17", "galaxy-a08", "galaxy-a07",
  "motorola-edge-60-fusion", "moto-g-max-5g", "moto-g37-5g", "moto-g06",
  "poco-x7-pro", "redmi-note-14-5g", "redmi-note-14", "poco-c75", "redmi-a3",
  "realme-c100x", "realme-c85", "infinix-hot-70", "tecno-spark-go-3", "oppo-a6", "oppo-a6k", "oppo-a6t", "honor-x7d", "honor-x5b-plus",
];
const lit = (v) => (v === null ? "null" : typeof v === "string" ? `'${v.replaceAll("'", "''")}'` : String(v));
const values = (rows) => rows.map((r) => `  (${r.map(lit).join(", ")})`).join(",\n");
const cols = ["id", "kind", "brand", "name", "note", "glyph", "sub", "tier", "inches", "mp", "mah", "net", "used", "folds"];
// cada um entra logo depois do aparelho que já estava antes dele na vitrine
let before = null;
let step = 0;
const rows = [];
for (const p of starting.filter((p) => p.kind === "phone")) {
  if (joined.includes(p.id)) rows.push({ p, before, step: ++step });
  else [before, step] = [p.id, 0];
}
if (rows.length !== joined.length) throw new Error("Há aparelho do lote que não está em src/lib/catalog.ts.");
// as posições vão de dez em dez: onde entram mais de nove, o que vem depois anda um pouco para a frente
const tight = rows.filter((r) => r.step === 10).map((r) => r.before);
const wrong = list.find((m) => m.id === "galaxy-a08").pending.network;

writeFileSync(
  new URL(lote, root),
  `-- Aparelhos de custo-benefício e as fichas deles. Gerado por scripts/fichas.mjs, de public/fichas.json e src/lib/catalog.ts.
-- Repetir é seguro: aparelho que a loja já tem, com o preço e o saldo dela, não muda.
select private.load_models($fichas$[
${list
  .filter((m) => !sent.has(m.id))
  .map((m) => JSON.stringify(m))
  .join(",\n")}
]$fichas$);

-- a ficha do Galaxy A08 dizia 5G, como a página da loja oficial, mas o processador só alcança 4G
update public.model_evidence e set pending = pending || jsonb_build_object('network', ${lit(wrong)})
where model_id = 'galaxy-a08' and exists (select 1 from public.phone_models m where m.id = e.model_id and m.specs ->> 'network' = '5G');
update public.phone_models set specs = specs - 'network' where id = 'galaxy-a08' and specs ->> 'network' = '5G';

${tight
  .map(
    (id) => `-- abre lugar depois de ${id}: a ordem do que a loja já tem continua a mesma
update public.products set position = position + 20
where position > (select position from public.products where id = ${lit(id)}) and not exists (select 1 from public.products where id = ${lit(rows.findLast((r) => r.before === id).p.id)});

`,
  )
  .join("")}-- num banco vazio, quem traz os aparelhos é a carga inicial (supabase/seed.sql)
with novo (${cols.join(", ")}, depois_de, passo) as (values
${values(rows.map(({ p, before, step }) => [...cols.map((c) => p[c]), before, step]))}
), entrou as (
  insert into public.products (${cols.join(", ")}, position)
  select ${cols.map((c) => `n.${c}`).join(", ")}, coalesce((select position from public.products where id = n.depois_de), (select max(position) from public.products)) + n.passo
  from novo n where exists (select 1 from public.products)
  on conflict (id) do nothing returning id
)
insert into public.variants (product_id, sku, gb, price, stock)
select v.product_id, v.sku, v.gb, v.price, case when coalesce((select demo from public.settings), true) then v.stock else 0 end
from (values
${values(rows.flatMap(({ p }) => p.variants.map((v) => [p.id, v.sku, v.gb, v.price, v.stock])))}
) v (product_id, sku, gb, price, stock) join entrou e on e.id = v.product_id
on conflict (sku) do nothing;

-- o saldo fictício fica marcado como demonstração, a identificar, como o dos outros aparelhos
select private.adopt_stock();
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
