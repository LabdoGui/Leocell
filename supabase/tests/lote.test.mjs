/** Os aparelhos de custo-benefício entrando num banco que já está em uso, como o da loja. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { file, fresh, lote, sql } from "./apoio.mjs";

// prettier-ignore
const ids = [
  "galaxy-a26-5g", "galaxy-a17", "galaxy-a08", "galaxy-a07", "motorola-edge-60-fusion", "moto-g-max-5g", "moto-g37-5g", "moto-g06",
  "poco-x7-pro", "redmi-note-14-5g", "redmi-note-14", "poco-c75", "redmi-a3",
  "realme-c100x", "realme-c85", "infinix-hot-70", "tecno-spark-go-3", "oppo-a6", "oppo-a6k", "oppo-a6t", "honor-x7d", "honor-x5b-plus",
];
const mine = `in (${ids.map((x) => `'${x}'`).join(", ")})`;
const count = (t, w = "true") => +sql(`select count(*) from public.${t} where ${w}`);
const order = () => sql("select string_agg(id, ',' order by position) from products");
const added = () => sql(`select string_agg(concat_ws(':', product_id, sku, gb, price, stock, pending), ',' order by sku) from variants where product_id ${mine}`);
const kept = () =>
  sql(`select md5(string_agg(concat_ws('|', p.id, p.name, p.model_id, v.sku, v.price, v.stock, v.pending, c.qty), ',' order by v.sku))
    from products p join variants v on v.product_id = p.id left join to_classify c on c.sku = v.sku where p.id not ${mine}`);
const totals = () => ["products", "variants", "movements", "phone_models", "model_configs"].map((t) => count(t));

let want;
before(() => {
  assert.equal(readFileSync(lote, "utf8").match(/'phone', /g).length, ids.length, "a lista deste teste acompanha a migração");
  fresh();
  want = { added: added(), order: order() };
  fresh(ids);
});
after(() => fresh());

test("entram na loja em uso com ficha, preço e saldo a identificar; o resto não muda", () => {
  assert.equal(count("products", `id ${mine}`), 0);
  assert.equal(sql("select specs ->> 'network' from phone_models where id = 'galaxy-a08'"), "5G", "como está hoje na loja");
  sql("update variants set price = 1234 where sku = 'moto-g17-128'");
  const was = kept();
  file(lote);
  assert.equal(added(), want.added, "o mesmo que a carga inicial traz");
  assert.equal(order(), want.order, "mesma ordem na vitrine");
  assert.equal(kept(), was);
  assert.equal(count("products", `id ${mine} and model_id = id`), ids.length, "todos com ficha");
  const own = `sku in (select sku from public.variants where product_id ${mine})`;
  assert.equal(count("to_classify", `${own} and demo and qty > 0`), count("variants", own), "saldo de demonstração em todos");
  assert.equal(sql("select specs ? 'network' from phone_models where id = 'galaxy-a08'"), "f", "o A08 não é anunciado como 5G");
});

test("repetir não duplica, e o que a loja mudou fica como ela deixou", () => {
  sql("update variants set price = 555 where sku = 'moto-g06-64'; update products set name = 'Moto G06 da loja' where id = 'moto-g06'");
  const was = totals();
  file(lote);
  assert.deepEqual(totals(), was);
  assert.equal(sql("select p.name || ' ' || v.price from variants v join products p on p.id = v.product_id where v.sku = 'moto-g06-64'"), "Moto G06 da loja 555.00");
});

test("com a loja aberta de verdade, nada entra com saldo inventado", () => {
  fresh(ids);
  // a loja já tirou o saldo fictício e o aviso
  sql("update to_classify set qty = 0; delete from stock_levels; update settings set demo = false");
  file(lote);
  assert.equal(count("products", `id ${mine}`), ids.length);
  assert.equal(count("variants", `product_id ${mine} and (stock > 0 or pending)`), 0);
});
