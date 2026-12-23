/**
 * Quem pode o quê, conferido pela API como um navegador faria.
 * Só contra o Supabase local: npx supabase start && npm run test:banco
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = "http://127.0.0.1:54321";
const status = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
const { PUBLISHABLE_KEY: key, SECRET_KEY: secret, DB_URL } = status;
const client = (k = key) => createClient(url, k, { auth: { persistSession: false, autoRefreshToken: false } });
const sql = (q) => execFileSync("psql", [DB_URL, "-qtAc", q], { encoding: "utf8" }).trim();
const redeem = async (body) => {
  const r = await fetch(`${url}/functions/v1/acesso`, { method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const firstCode = (code, when = "now() + interval '1 hour'") => sql(`insert into private.invites values (private.hash('${code}'), null, ${when})`);
const enter = async (email, password) => {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password });
  return { c, error };
};

const anon = client();
const owner = "dono@exemplo.test";
const worker = "balcao@exemplo.test";
const pass = "senha-longa-de-teste";
let boss, staff, stranger;

before(async () => {
  sql("delete from auth.users; delete from private.invites; delete from public.views; delete from public.warranties");
});

test("cliente lê a vitrine e nada além dela", async () => {
  sql("update variants set active = false where product_id = 'iphone-11' or sku = 'iphone-13-128'");
  const { data: p } = await anon.from("products").select("id, variants(sku)");
  assert.ok(p.length > 70);
  assert.ok(!p.some((x) => x.id === "iphone-11"));
  const { data: v } = await anon.from("variants").select("sku");
  assert.ok(!v.some((x) => /^iphone-(11-\d+|13-128)$/.test(x.sku)));
  assert.ok(v.some((x) => x.sku === "iphone-13-256"));
  assert.equal((await anon.from("settings").select("*")).data.length, 1);
  for (const t of ["warranties", "views", "staff"]) assert.equal((await anon.from(t).select("*")).error?.code, "42501", t);
  sql("update variants set active = true");
});

test("cliente não escreve nem chama função da equipe", async () => {
  const tries = [
    anon.from("variants").update({ price: 1 }).eq("sku", "iphone-13-128"),
    anon.from("products").insert({ id: "x", kind: "accessory", brand: "Carga", name: "x" }),
    anon.from("products").delete().eq("id", "iphone-13"),
    anon.from("settings").update({ installments: 1 }).eq("id", true),
    anon.from("staff").insert({ user_id: crypto.randomUUID(), email: "x@x.test", owner: true }),
    anon.rpc("move_stock", { item: "iphone-13-128", delta: 5 }),
    anon.rpc("save_product", { p: { id: "iphone-13", variants: [{}] }, is_new: false }),
    anon.rpc("product_views", { days: 7 }),
    anon.rpc("create_invite", { for_email: "x@x.test" }),
    anon.rpc("check_invite", { code: "x", for_email: owner }),
    anon.rpc("accept_invite", { code: "x", for_email: owner, account: crypto.randomUUID() }),
  ];
  for (const [i, t] of tries.entries()) assert.equal((await t).error?.code, "42501", `tentativa ${i}`);
  assert.match((await anon.schema("private").from("invites").select("*")).error?.message ?? "", /schema/i);
});

test("ninguém se cadastra sozinho", async () => {
  assert.ok((await client().auth.signUp({ email: "fora@exemplo.test", password: pass })).error);
});

test("primeiro acesso: só com código válido, uma vez, e vira dono", async () => {
  firstCode("AAAA-1111", "now() - interval '1 minute'");
  firstCode("bbbb2222");
  assert.equal((await redeem({ code: "AAAA-1111", email: owner, password: pass })).status, 403, "vencido");
  assert.equal((await redeem({ code: "errado", email: owner, password: pass })).status, 403, "errado");
  assert.equal((await redeem({ code: "BBBB-2222", email: owner, password: "curta" })).body.error, "senha");
  assert.equal((await redeem({ code: "BBBB-2222", email: "sem-arroba", password: pass })).body.error, "email");
  assert.equal(sql("select count(*) from auth.users"), "0");
  assert.deepEqual(await redeem({ code: "BBBB-2222", email: ` ${owner.toUpperCase()} `, password: pass }), { status: 200, body: { error: null } });
  assert.equal((await redeem({ code: "BBBB-2222", email: "outro@exemplo.test", password: pass })).status, 403, "usado");
  assert.equal(sql("select count(*) from auth.users"), "1");
  const { c, error } = await enter(owner, pass);
  assert.equal(error, null);
  boss = c;
  assert.deepEqual((await boss.from("staff").select("email, owner")).data, [{ email: owner, owner: true }]);
});

test("dono convida; o código vale só para aquele e-mail", async () => {
  const { data: code } = await boss.rpc("create_invite", { for_email: worker });
  assert.match(code, /^([0-9a-f]{4}-){3}[0-9a-f]{4}$/);
  assert.equal((await redeem({ code, email: "intruso@exemplo.test", password: pass })).status, 403);
  assert.equal((await redeem({ code, email: worker, password: pass })).status, 200);
  staff = (await enter(worker, pass)).c;
  assert.equal((await staff.from("staff").select("owner").eq("email", worker).single()).data.owner, false);
});

test("equipe muda preço e estoque, mas não administra pessoas", async () => {
  const up = await staff.from("variants").update({ price: 2500 }).eq("sku", "iphone-13-128").select("price").single();
  assert.equal(up.data.price, 2500);
  assert.equal((await staff.rpc("create_invite", { for_email: "x@exemplo.test" })).error?.code, "42501");
  assert.deepEqual((await staff.from("staff").delete().eq("email", owner).select()).data, []);
  assert.deepEqual((await staff.from("staff").delete().eq("email", worker).select()).data, []);
  assert.equal((await staff.from("staff").update({ owner: true }).eq("email", worker)).error?.code, "42501");
  assert.deepEqual((await boss.from("staff").delete().eq("email", owner).select()).data, [], "o dono não se remove");
});

test("estoque: movimentos simultâneos somam, sem passar de zero", async () => {
  sql("update variants set stock = 5 where sku = 'iphone-13-128'");
  await Promise.all([boss, staff, boss, staff, boss, staff].map((c, i) => c.rpc("move_stock", { item: "iphone-13-128", delta: i % 3 ? -1 : 1 })));
  assert.equal(sql("select stock from variants where sku = 'iphone-13-128'"), "3");
  assert.equal((await staff.rpc("move_stock", { item: "iphone-13-128", delta: -50 })).data, 0);
  assert.equal((await staff.rpc("move_stock", { item: "nada", delta: 1 })).data, null);
});

test("oferta precisa ser menor que o preço", async () => {
  const set = (c) => staff.from("variants").update(c).eq("sku", "iphone-13-128").select("sku").single();
  assert.match((await set({ offer_price: 2500 })).error.message, /oferta_menor_que_preco/);
  assert.equal((await set({ offer_price: 2300, offer_until: "2027-01-10" })).error, null);
  assert.match((await set({ price: 2200 })).error.message, /oferta_menor_que_preco/);
});

test("ficha: cria, altera sem mexer em estoque e oferta, recusa repetido e sem versão", async () => {
  const p = {
    id: "teste-1",
    kind: "phone",
    brand: "Realme",
    name: "Teste 1",
    note: "",
    glyph: "1",
    sub: "",
    tier: "base",
    inches: 6.5,
    mp: 50,
    mah: null,
    net: "5G",
    used: false,
    folds: false,
    warranty_days: 90,
    position: 5,
    art: null,
  };
  const v = (gb, price, stock) => ({ sku: `teste-1-${gb}`, gb, price, stock, active: true });
  assert.equal((await staff.rpc("save_product", { p: { ...p, variants: [v(128, 900, 4), v(256, 1100, 2)] }, is_new: true })).error, null);
  assert.equal((await staff.rpc("save_product", { p: { ...p, variants: [v(128, 900, 4)] }, is_new: true })).error.code, "23505");
  assert.match((await staff.rpc("save_product", { p: { ...p, variants: [] }, is_new: false })).error.message, /sem_versao/);
  await staff.from("variants").update({ offer_price: 800 }).eq("sku", "teste-1-128");
  assert.equal((await staff.rpc("save_product", { p: { ...p, name: "Teste um", variants: [v(128, 950, 99), v(512, 1500, 1)] }, is_new: false })).error, null);
  const { data } = await staff.from("products").select("name, warranty_days, variants(gb, price, stock, offer_price)").eq("id", "teste-1").single();
  data.variants.sort((a, b) => a.gb - b.gb);
  assert.deepEqual(data, {
    name: "Teste um",
    warranty_days: 90,
    variants: [
      { gb: 128, price: 950, stock: 4, offer_price: 800 },
      { gb: 512, price: 1500, stock: 1, offer_price: null },
    ],
  });
  assert.match((await staff.rpc("save_product", { p: { ...p, id: "nada", variants: [v(1, 1, 1)] }, is_new: false })).error.message, /nao_encontrado/);
  assert.equal((await staff.from("products").delete().eq("id", "teste-1").select()).data.length, 1);
  assert.equal(sql("select count(*) from variants where product_id = 'teste-1'"), "0");
});

test("visualizações: cliente soma, equipe lê", async () => {
  for (let i = 0; i < 3; i++) assert.equal((await anon.rpc("register_view", { product: "iphone-13" })).error, null);
  await anon.rpc("register_view", { product: "galaxy-a17-5g" });
  await anon.rpc("register_view", { product: "nao-existe" });
  sql("insert into views values ('iphone-11', current_date - 40, 9)");
  const { data } = await staff.rpc("product_views", { days: 30 });
  assert.equal(data[0].product_id, "iphone-13");
  assert.equal(data[0].total, 3);
  assert.ok(!data.some((x) => x.product_id === "iphone-11"));
  assert.equal((await staff.rpc("product_views", { days: 90 })).data[0].product_id, "iphone-11");
});

test("garantias: vencimento calculado, só para a equipe", async () => {
  const w = { customer: "Cliente Teste", phone: "49 90000-0000", product: "iPhone 13 128 GB", imei: "", sold_on: "2026-12-01", days: 90, notes: "" };
  const { data, error } = await staff.from("warranties").insert(w).select("ends_on").single();
  assert.equal(error, null);
  assert.equal(data.ends_on, "2027-03-01");
});

test("conta fora da equipe não vê nem muda nada da loja", async () => {
  const admin = client(secret);
  await admin.auth.admin.createUser({ email: "fora@exemplo.test", password: pass, email_confirm: true });
  stranger = (await enter("fora@exemplo.test", pass)).c;
  for (const t of ["warranties", "views", "staff"]) assert.deepEqual((await stranger.from(t).select("*")).data, [], t);
  assert.deepEqual((await stranger.from("variants").update({ price: 1 }).eq("sku", "iphone-13-128").select()).data, []);
  assert.deepEqual((await stranger.from("settings").update({ installments: 1 }).eq("id", true).select()).data, []);
  assert.equal((await stranger.from("products").insert({ id: "x", kind: "accessory", brand: "Carga", name: "x" })).error?.code, "42501");
  assert.equal((await stranger.from("warranties").insert({ customer: "a", product: "b", sold_on: "2026-01-01", days: 1 })).error?.code, "42501");
  assert.equal((await stranger.rpc("move_stock", { item: "iphone-13-128", delta: 5 })).data, null);
  assert.equal((await stranger.rpc("create_invite", { for_email: "x@x.test" })).error?.code, "42501");
});

test("conta que já existia: o código troca a senha e derruba quem estava dentro", async () => {
  const { data: code } = await boss.rpc("create_invite", { for_email: "fora@exemplo.test" });
  assert.equal((await redeem({ code, email: "fora@exemplo.test", password: "outra-senha-longa" })).status, 200);
  assert.ok((await enter("fora@exemplo.test", pass)).error, "senha antiga");
  assert.equal((await enter("fora@exemplo.test", "outra-senha-longa")).error, null);
  assert.ok((await stranger.auth.refreshSession()).error, "sessão antiga");
});

test("removido perde o acesso na hora", async () => {
  assert.equal((await boss.from("staff").delete().eq("email", worker).select()).data.length, 1);
  assert.deepEqual((await staff.from("variants").update({ price: 1 }).eq("sku", "iphone-13-128").select()).data, []);
  assert.deepEqual((await staff.from("warranties").select("*")).data, []);
});
