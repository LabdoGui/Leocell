// Gera supabase/seed.sql a partir de src/lib/catalog.ts: npm run seed
import { writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

// os arquivos do site importam sem extensão, como o Next aceita
registerHooks({ resolve: (path, context, next) => next(/^\.\/[\w-]+$/.test(path) ? `${path}.ts` : path, context) });
const { starting } = await import("../src/lib/product.ts");

const lit = (v) => (v === null ? "null" : typeof v === "string" ? `'${v.replaceAll("'", "''")}'` : String(v));
const insert = (table, rows) => {
  const cols = Object.keys(rows[0]);
  return `insert into public.${table} (${cols.join(", ")}) values\n${rows.map((r) => `  (${cols.map((c) => lit(r[c])).join(", ")})`).join(",\n")};\n`;
};
const products = starting.map(({ variants, ...p }) => p);
const variants = starting.flatMap((p) => p.variants.map((v) => ({ product_id: p.id, ...v })));

writeFileSync(
  new URL("../supabase/seed.sql", import.meta.url),
  `-- Primeira carga: preços de referência e estoque fictício. Gerado por scripts/seed.mjs.\n${insert("products", products)}\n${insert("variants", variants)}`,
);
console.log(`${products.length} produtos, ${variants.length} versões`);
