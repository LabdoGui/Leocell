/**
 * Regras do estoque pela API, como o painel e o site usam. Os dados são fictícios e locais.
 * npx supabase start && npm run test:banco
 */
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { call, client, fresh, imei, member, op, sql } from "./apoio.mjs";

const anon = client();
let boss, staff;
const place = {};
const stock = (sku) => +sql(`select stock from variants where sku = '${sku}'`);
const moves = (where) => +sql(`select count(*) from movements where ${where}`);
const cap = (sku, model, style, design, print, location, qty, more = {}) => ({
  sku,
  isNew: true,
  attrs: { style, material: "Silicone", finish: "Fosco", design, ...(print && { print }), ...more.attrs },
  color: "Preta",
  fits: [].concat(model).map((m) => ({ model: m, proof: "embalagem" })),
  photos: [],
  price: 49.9,
  qty,
  location: place[location],
  ...more.line,
});
const product = { id: "capa-de-silicone", name: "Capa de silicone", brand: "Capinhas", art: "case" };
const batch = (lines, extra) => ({ product, lines, ...extra });
const used = (over) => ({
  product: "iphone-15",
  gb: 128,
  color: "Preto",
  confirmed: true,
  condition: "seminovo",
  location: place.A1,
  battery_state: "nao-informado",
  photos: [],
  marks: {},
  checks: {},
  ...over,
});

before(async () => {
  fresh();
  boss = await member("dono@exemplo.test", { owner: true });
  staff = await member("balcao@exemplo.test");
  for (const name of ["A1", "A2", "A3", "B1"]) place[name] = await call(staff, "save_location", { place: null, title: name });
});

test("1. lote de quatro capas: venda tira só da escolhida; outra arte floral tem saldo próprio", async () => {
  const id = op();
  const p = batch([
    cap("CAP-001", "iphone-15", "Clássica", "lisa", null, "A1", 5),
    cap("CAP-002", "iphone-15", "Clássica", "estampada", "Floral 02", "A2", 2),
    cap("CAP-003", "iphone-15-pro", "Clássica", "estampada", "Floral 02", "A3", 4),
    cap("CAP-004", "iphone-15", "Reforçada", "lisa", null, "B1", 3),
  ]);
  assert.deepEqual((await call(staff, "save_batch", { op: id, p })).skus, ["CAP-001", "CAP-002", "CAP-003", "CAP-004"]);
  assert.equal((await call(staff, "save_batch", { op: id, p })).repeated, true, "reenvio não dá entrada de novo");
  assert.match((await call(staff, "save_batch", { op: id, p: { ...p, reason: "outra" } })).error, /operacao_diferente/);
  const sale = op();
  const sell = { op: sale, p: { action: "venda", sku: "CAP-002", qty: 1 } };
  assert.equal((await call(staff, "stock_move", sell)).available, 1);
  assert.equal((await call(staff, "stock_move", sell)).repeated, true);
  assert.deepEqual(["CAP-001", "CAP-002", "CAP-003", "CAP-004"].map(stock), [5, 1, 4, 3]);
  const again = await call(staff, "save_batch", { op: op(), p: batch([cap("CAP-005", "iphone-15", "Clássica", "estampada", "Floral 03", "A2", 6)]) });
  assert.deepEqual(again.skus, ["CAP-005"]);
  assert.deepEqual(["CAP-002", "CAP-005"].map(stock), [1, 6]);
});

test("mesma capa escrita de outro jeito é recusada e indica o SKU; entrada nele soma", async () => {
  const twin = cap(null, "iphone-15", " CLASSICA ", "estampada", "floral  02", "A2", 3, { line: { color: "PRETA", price: 10, details: { supplier: "Outro fornecedor" } } });
  assert.match((await call(staff, "save_batch", { op: op(), p: batch([twin]) })).error, /ja_existe:CAP-002/);
  assert.equal(stock("CAP-002"), 1);
  assert.deepEqual((await call(staff, "save_batch", { op: op(), p: { lines: [{ sku: "cap-002", isNew: false, qty: 3, location: place.A2 }] } })).skus, ["CAP-002"]);
  assert.equal(stock("CAP-002"), 4);
  await call(staff, "stock_move", { op: op(), p: { action: "baixa", sku: "CAP-002", qty: 3, reason: "volta ao cenário" } });
  const { skus } = await call(staff, "save_batch", { op: op(), p: batch([cap(null, "iphone-15", "Clássica", "lisa", null, "A1", 1, { attrs: { finish: "Brilhante" } })]) });
  assert.match(skus[0], /^CAP-\d{5}$/, "acabamento diferente é outra variação, com SKU automático");
});

test("lote com um erro não grava nada", async () => {
  const n = sql("select count(*) from variants");
  const bad = batch([cap("CAP-900", "iphone-15", "Fina", "lisa", null, "A1", 1), cap("CAP-901", "iphone-15", "Fina", "estampada", null, "A1", 1)]);
  assert.match((await call(staff, "save_batch", { op: op(), p: bad })).error, /sem_estampa/);
  assert.match((await call(staff, "save_batch", { op: op(), p: batch([cap("cap-001", "iphone-15", "Fina", "lisa", null, "A1", 1)]) })).error, /sku_repetido/);
  assert.equal(sql("select count(*) from variants"), n);
});

test("2. uma capa com dois encaixes: aparece nos dois modelos e conta uma vez só", async () => {
  await call(staff, "save_batch", { op: op(), p: batch([cap("CAP-010", ["iphone-13", "iphone-14"], "Fina", "lisa", null, "A1", 7)]) });
  for (const m of ["iphone-13", "iphone-14"]) {
    const { data } = await anon.from("variants").select("sku, stock, variant_fits!inner(model_id)").eq("variant_fits.model_id", m);
    assert.deepEqual(
      data.map((v) => [v.sku, v.stock]),
      [["CAP-010", 7]],
      m,
    );
  }
  assert.equal(sql("select sum(qty) from stock_levels where sku = 'CAP-010'"), "7");
  // tirar e pôr encaixe não mexe em saldo
  const l = cap("CAP-010", ["iphone-13", "iphone-14", "iphone-15"], "Fina", "lisa", null, "A1", 7);
  assert.equal((await call(staff, "save_variant", { p: l })).error, undefined);
  assert.equal(stock("CAP-010"), 7);
});

test("sem encaixe confirmado ou com desenho a conferir, a capa não vai ao site", async () => {
  await call(staff, "save_batch", {
    op: op(),
    p: batch([cap("CAP-020", [], "Carteira", "lisa", null, "A1", 2), cap("CAP-021", "iphone-15", "Carteira", "conferir", null, "A1", 2)]),
  });
  assert.deepEqual((await anon.from("variants").select("sku").in("sku", ["CAP-020", "CAP-021"])).data, []);
  assert.equal((await staff.from("variants").select("sku").in("sku", ["CAP-020", "CAP-021"])).data.length, 2);
});

test("3. duas vendas ao mesmo tempo da última peça: só uma sai", async () => {
  assert.equal(stock("CAP-002"), 1);
  const r = await Promise.all([boss, staff, boss, staff].map((c) => call(c, "stock_move", { op: op(), p: { action: "venda", sku: "CAP-002", qty: 1 } })));
  assert.equal(r.filter((x) => !x.error).length, 1);
  assert.ok(r.filter((x) => x.error).every((x) => /saldo_insuficiente/.test(x.error)));
  assert.equal(stock("CAP-002"), 0);
});

test("3. reserva vira venda uma vez; cancelamento e devolução não duplicam", async () => {
  const before = moves("sku = 'CAP-004'");
  const go = (p, id = op()) => call(staff, "stock_move", { op: id, p: { sku: "CAP-004", ...p } });
  await go({ action: "reserva", qty: 2, customer: "Cliente de teste" });
  assert.equal(stock("CAP-004"), 1, "reservado sai do disponível");
  assert.match((await go({ action: "venda", qty: 2 })).error, /saldo_insuficiente/, "reservado não é vendido por engano");
  const res = +sql("select id from reservations where sku = 'CAP-004'");
  const twice = await Promise.all([go({ action: "venda", reservation: res }), go({ action: "venda", reservation: res })]);
  assert.equal(twice.filter((x) => !x.error).length, 1);
  assert.equal(twice.filter((x) => /reserva_encerrada/.test(x.error)).length, 1);
  assert.equal(stock("CAP-004"), 1);
  const sale = twice.find((x) => !x.error).movement;

  await go({ action: "reserva", qty: 1 });
  const res2 = +sql("select max(id) from reservations where sku = 'CAP-004'");
  const id = op();
  await go({ action: "cancelar", reservation: res2 }, id);
  assert.equal((await go({ action: "cancelar", reservation: res2 }, id)).repeated, true);
  assert.match((await go({ action: "cancelar", reservation: res2 })).error, /reserva_encerrada/);
  assert.equal(stock("CAP-004"), 1);

  assert.equal((await go({ action: "devolucao", qty: 1, sale })).available, 2);
  assert.match((await go({ action: "devolucao", qty: 2, sale })).error, /devolucao_maior/);
  assert.equal(stock("CAP-004"), 2);
  assert.equal(moves("sku = 'CAP-004'") - before, 5, "reserva, venda, reserva, cancelamento, devolução");
});

test("transferência preserva o total; ajuste exige motivo e fica no histórico", async () => {
  const go = (p) => call(staff, "stock_move", { op: op(), p: { sku: "CAP-001", ...p } });
  assert.equal((await go({ action: "transferir", qty: 2, location: place.A1, to: place.B1 })).available, 5);
  assert.equal(sql("select string_agg(p.name || ':' || qty, ',' order by p.name) from stock_levels l join locations p on p.id = l.location_id where sku = 'CAP-001'"), "A1:3,B1:2");
  assert.match((await go({ action: "transferir", qty: 9, location: place.A1, to: place.B1 })).error, /saldo_insuficiente/);
  assert.match((await go({ action: "venda", qty: 1 })).error, /escolha_o_local/, "com dois locais, o vendedor diz de onde saiu");
  assert.match((await go({ action: "ajuste", count: 4, location: place.A1 })).error, /sem_motivo/);
  assert.equal((await go({ action: "ajuste", count: 4, location: place.A1, reason: "Contagem de teste" })).available, 6);
  assert.equal(sql("select by_email || '|' || delta || '|' || reason from movements where sku = 'CAP-001' and kind = 'ajuste'"), "balcao@exemplo.test|1|Contagem de teste");
  assert.ok((await boss.from("movements").update({ reason: "x" }).gt("id", 0)).error);
  assert.throws(() => sql("update movements set qty = 0"), /historico_nao_muda/);
});

test("quem edita a descrição não altera saldo", async () => {
  assert.equal((await staff.from("variants").update({ stock: 50 }).eq("sku", "CAP-001")).error.code, "42501");
  assert.equal((await staff.from("stock_levels").update({ qty: 50 }).eq("sku", "CAP-001")).error.code, "42501");
  const l = { ...cap("CAP-001", "iphone-15", "Clássica", "lisa", null, "A1", 500), stock: 500, details: { min_stock: 2, barcode: "7890000000017" } };
  assert.equal((await call(staff, "save_variant", { p: l })).error, undefined);
  assert.equal(stock("CAP-001"), 6);
});

test("4. iPhone 15 não aceita 1 TB; iPhone 15 Pro aceita; capa do base não aparece no Pro", async () => {
  const unit = (p) => call(staff, "save_unit", { op: op(), p: used({ price: 5000, serie: `S${Math.random().toString(36).slice(2, 10)}`, ...p }) });
  assert.match((await unit({ gb: 1024 })).error, /capacidade_invalida/);
  assert.equal((await unit({ product: "iphone-15-pro", gb: 1024, color: "Titânio natural" })).status, "disponivel");
  const { data } = await anon.from("variant_fits").select("sku").eq("model_id", "iphone-15-pro");
  assert.deepEqual(
    data.map((x) => x.sku),
    ["CAP-003"],
  );
});

test("combinação que a fonte não confirma pede conferência na caixa e fica registrada", async () => {
  const p = used({ product: "galaxy-a17-5g", color: "Roxo inventado", condition: "novo-lacrado", serie: "TESTECOR1" });
  assert.match((await call(staff, "save_unit", { op: op(), p: { ...p, confirmed: false } })).error, /configuracao_nao_confirmada/);
  assert.equal((await call(staff, "save_unit", { op: op(), p: { ...p, confirmed: true } })).status, "disponivel");
  assert.equal(sql("select source || '|' || by_email from model_configs where color = 'Roxo inventado'"), "loja|balcao@exemplo.test");
});

test("5. dois seminovos iguais guardam bateria, fotos e avarias próprias; vender um deixa o outro", async () => {
  const add = (p) => call(staff, "save_unit", { op: op(), p: used({ battery_state: "medido", battery_on: "2026-12-20", warranty_days: 90, ...p }) });
  const a = await add({
    battery: 87,
    imei1: imei(35000000000001),
    photos: ["a.webp"],
    marks: { laterais: "Risco leve" },
    unit_price: 3100,
    checks: { toque: "aprovado", biometria: "reprovado" },
  });
  const b = await add({ battery: 94, imei1: imei(35000000000002), photos: ["b.webp"], warranty_days: 120 });
  assert.equal(a.sku, b.sku);
  assert.match(a.code, /^AP-\d{5}$/);
  assert.equal(stock(a.sku), 2);
  const list = async () => (await anon.from("units").select("code, battery, photos, marks, price, warranty_days").eq("sku", a.sku).order("code")).data;
  assert.deepEqual(await list(), [
    { code: a.code, battery: 87, photos: ["a.webp"], marks: { laterais: "Risco leve" }, price: 3100, warranty_days: 90 },
    { code: b.code, battery: 94, photos: ["b.webp"], marks: {}, price: null, warranty_days: 120 },
  ]);
  const r = await Promise.all([1, 2].map(() => call(staff, "unit_move", { op: op(), p: { unit: a.id, action: "vender" } })));
  assert.equal(r.filter((x) => !x.error).length, 1, "o mesmo aparelho não sai duas vezes");
  assert.deepEqual(
    (await list()).map((x) => x.battery),
    [94],
  );
  assert.equal(stock(a.sku), 1);
  // o vendido volta com a mesma identidade
  assert.match((await add({ battery: 87, imei1: imei(35000000000001) })).error, new RegExp(`imei_de_vendido:${a.code}`));
  assert.equal((await call(staff, "unit_move", { op: op(), p: { unit: a.id, action: "devolver", reason: "Troca" } })).status, "conferencia");
  assert.equal(stock(a.sku), 1, "volta em conferência, fora do disponível");
  assert.equal((await call(staff, "unit_move", { op: op(), p: { unit: a.id, action: "liberar" } })).status, "disponivel");
  assert.equal(stock(a.sku), 2);
});

test("IMEI: confere o dígito, não repete nem trocando de campo, e sem número o aparelho espera", async () => {
  const add = (p) => call(staff, "save_unit", { op: op(), p: used(p) });
  assert.match((await add({ imei1: "350000000000019" })).error, /imei_invalido/);
  assert.match((await add({ imei1: imei(35000000000009), imei2: imei(35000000000002) })).error, /imei_repetido/);
  assert.match((await add({ imei1: imei(35000000000008), imei2: imei(35000000000008) })).error, /imei_repetido/);
  const u = await add({});
  assert.equal(u.status, "conferencia");
  assert.match((await call(staff, "unit_move", { op: op(), p: { unit: u.id, action: "liberar" } })).error, /sem_imei/);
  assert.match((await call(staff, "unit_move", { op: op(), p: { unit: u.id, action: "vender" } })).error, /aparelho_indisponivel/);
  assert.equal(sql("select count(*) from units where sku = ''"), "0");
});

test("reserva de aparelho: só vende com a própria reserva; não reserva duas vezes", async () => {
  const u = await call(staff, "save_unit", { op: op(), p: used({ serie: "RESERVA01" }) });
  const go = (p) => call(staff, "unit_move", { op: op(), p: { unit: u.id, ...p } });
  assert.equal((await go({ action: "reservar", customer: "Teste" })).status, "reservado");
  assert.match((await go({ action: "reservar" })).error, /aparelho_indisponivel/);
  assert.match((await go({ action: "vender" })).error, /aparelho_reservado/);
  const res = +sql(`select id from reservations where unit_id = ${u.id}`);
  assert.equal((await go({ action: "vender", reservation: res })).status, "vendido");
  assert.equal(sql(`select status from reservations where id = ${res}`), "vendida");
});

test("seminovo de um modelo que só vendia novo ganha produto próprio com a mesma ficha", async () => {
  const p = used({ product: "galaxy-a17-5g", color: "Cinza", ram: 4, price: 700, serie: "USADO0001" });
  const u = await call(staff, "save_unit", { op: op(), p });
  assert.equal(u.error, undefined);
  assert.equal(
    sql(`select p.id || '|' || p.used || '|' || p.model_id from variants v join products p on p.id = v.product_id where sku = '${u.sku}'`),
    "galaxy-a17-5g-seminovo|true|galaxy-a17-5g",
  );
});

test("saldo de demonstração não se vende e sai na primeira entrada real", async () => {
  const go = (p) => call(staff, "stock_move", { op: op(), p: { sku: "cabo-usb-c", ...p } });
  assert.match((await go({ action: "venda", qty: 1 })).error, /saldo_demonstracao/);
  assert.match((await staff.from("settings").update({ demo: false }).eq("id", true)).error.message, /saldo_demonstracao/);
  assert.equal((await go({ action: "entrada", qty: 10, location: place.A1 })).available, 10, "32 fictícios saem, 10 reais entram");
  assert.match((await call(staff, "clear_demo", {})).error, /sem_permissao/);
  assert.ok((await call(boss, "clear_demo", {})) > 100);
  assert.equal((await boss.from("settings").update({ demo: false }).eq("id", true)).error, null);
  assert.equal(stock("cabo-usb-c"), 10, "o real fica");
});

test("custo só para quem pode", async () => {
  await call(boss, "save_variant", { p: { ...cap("CAP-001", "iphone-15", "Clássica", "lisa", null, "A1", 0), cost: 12.5 } });
  assert.deepEqual((await staff.from("variant_costs").select("*")).data, []);
  assert.equal((await boss.from("variant_costs").select("cost")).data[0].cost, 12.5);
  await call(staff, "save_variant", { p: { ...cap("CAP-001", "iphone-15", "Clássica", "lisa", null, "A1", 0), cost: 1 } });
  assert.equal((await boss.from("variant_costs").select("cost")).data[0].cost, 12.5, "quem não vê também não troca");
});

test("7. o público não alcança IMEI, série, custo, fornecedor, notas nem histórico", async () => {
  for (const t of [
    "unit_codes",
    "unit_details",
    "unit_costs",
    "variant_costs",
    "variant_details",
    "inspections",
    "reservations",
    "movements",
    "locations",
    "stock_levels",
    "to_classify",
    "model_evidence",
    "model_configs",
  ])
    assert.equal((await anon.from(t).select("*")).error?.code, "42501", t);
  assert.equal((await anon.from("units").select("*")).error?.code, "42501", "aparelho só com colunas escolhidas");
  assert.equal((await anon.from("units").select("id")).error?.code, "42501");
  assert.equal((await anon.from("variant_fits").select("by_email")).error?.code, "42501");
  for (const [f, a] of [
    ["stock_move", { op: op(), p: {} }],
    ["save_batch", { op: op(), p: {} }],
    ["save_unit", { op: op(), p: {} }],
    ["unit_move", { op: op(), p: {} }],
    ["save_variant", { p: {} }],
    ["save_model", { p: {} }],
    ["load_models", { list: [] }],
    ["find_unit", { q: "USADO0001" }],
    ["save_location", { place: null, title: "x" }],
    ["remove_product", { pid: "iphone-15" }],
    ["clear_demo", {}],
  ])
    assert.equal((await call(anon, f, a)).code, "42501", f);
  const all = JSON.stringify((await anon.from("products").select("*, variants(*, variant_fits(sku, model_id)), phone_models(*)")).data);
  for (const word of ["USADO0001", imei(35000000000002), "exemplo.test", "supplier", "cost", "min_stock"]) assert.ok(!all.includes(word), word);
  assert.deepEqual(
    (await call(staff, "find_unit", { q: "usado-0001" })).map((x) => x.status),
    ["disponivel"],
  );
});

test("ficha: segunda carga não sobrescreve o que a loja validou, só mostra a diferença", async () => {
  const { data: m } = await staff.from("phone_models").select("*").eq("id", "galaxy-a17-5g").single();
  const { mah } = m.specs;
  assert.equal((await call(staff, "save_model", { p: { ...m, specs: { ...m.specs, mah: 4999 }, source: "Etiqueta da caixa" } })).error, undefined);
  const r = await call(staff, "load_models", { list: [{ ...m, configs: [], sources: [], pending: {} }] });
  assert.deepEqual(r.diffs, [{ model: m.id, field: "mah", now: 4999, next: mah }]);
  assert.equal(sql("select specs ->> 'mah' from phone_models where id = 'galaxy-a17-5g'"), "4999");
  assert.match(sql("select fields ->> 'mah' from model_evidence where model_id = 'galaxy-a17-5g'"), /Etiqueta da caixa.*|balcao@exemplo.test/);
});

test("produto com histórico é arquivado, não apagado", async () => {
  assert.equal(await call(staff, "remove_product", { pid: "iphone-15" }), "arquivado");
  assert.deepEqual((await anon.from("products").select("id").eq("id", "iphone-15")).data, []);
  assert.ok(+sql("select count(*) from movements m join variants v on v.sku = m.sku where product_id = 'iphone-15'") > 0);
});
