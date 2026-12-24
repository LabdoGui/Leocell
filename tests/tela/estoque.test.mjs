/** Os oito cenários do balcão, na tela, com o banco local. Nenhuma mensagem é enviada. */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { encode } from "uqr";
import { fresh, imei, member, sql } from "../../supabase/tests/apoio.mjs";
import { base, batch, box, close, counter, desk, inside, open, phone, picture, rows, search, shut, toast, write } from "./apoio.mjs";

const owner = "dono@exemplo.test";
const clerk = "balcao@exemplo.test";
const site = "https://leocell.leocelltelecom.workers.dev";
const stock = (...skus) => skus.map((s) => +sql(`select stock from variants where sku = '${s}'`));
let p;

before(async () => {
  fresh();
  await member(owner, { owner: true, costs: true });
  await member(clerk);
  p = await counter(owner);
});
// cada cenário começa com a tela recarregada: vale o que ficou no banco
beforeEach(async () => {
  await p.reload();
  await p.getByRole("searchbox").waitFor();
});
after(close);

test("1. lote de quatro capinhas, busca exata, venda de uma e recarga", async () => {
  const d = box(p);
  const lisa = { color: "preta", qty: 5, place: "A1", price: "49,90", sku: "CAP-001" };
  await batch(p, { fits: ["iphone 15"], style: "clássica", lines: [lisa, { color: "PRETA ", print: "Floral 02", qty: 2, place: "A2", sku: "CAP-002" }] });
  assert.match(await d.innerText(), /Capa clássica para iPhone 15\s+silicone preto fosco · Floral 02/);
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "2 variações salvas, 7 peças");
  await batch(p, { fits: ["iPhone 15 Pro"], style: "Classica", lines: [{ color: "Preta", print: "floral  02", qty: 4, place: "a3", price: "49,90", sku: "CAP-003" }] });
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "1 variação salva, 4 peças");
  await batch(p, { fits: ["iPhone 15"], style: "Reforçada", lines: [{ color: "Preta", qty: 3, place: "B1", price: "69,90", sku: "CAP-004" }] });
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "1 variação salva, 3 peças");

  await search(p, "iPhone 15 preta floral");
  assert.deepEqual(await rows(p), ["Capa clássica para iPhone 15 | silicone preto fosco · Floral 02 = 2"]);
  // a cliente prefere lisa: muda só a estampa
  await p.getByLabel("Estampa").selectOption("Lisa");
  assert.deepEqual((await rows(p)).sort(), ["Capa clássica para iPhone 15 | silicone preto fosco · lisa = 5", "Capa reforçada para iPhone 15 | silicone preto fosco · lisa = 3"]);
  await p.getByLabel("Estampa").selectOption("Floral 02");

  await p.locator(".stock-row").click();
  await d.getByRole("button", { name: "Dar baixa" }).click();
  await d.getByRole("button", { name: "Registrar venda" }).click();
  await toast(p, "Venda registrada");
  assert.deepEqual(stock("CAP-001", "CAP-002", "CAP-003", "CAP-004"), [5, 1, 4, 3]);
  await p.reload();
  await search(p, "cap-002");
  assert.deepEqual(await rows(p), ["Capa clássica para iPhone 15 | silicone preto fosco · Floral 02 = 1"]);
  await search(p, "capa iphone 15 preta");
  assert.equal((await rows(p)).length, 3, "a do Pro não entra na busca do 15");

  // segunda arte floral: outro saldo, a primeira não muda
  await batch(p, { fits: ["iPhone 15"], style: "Clássica", lines: [{ color: "Preta", print: "Floral 03", qty: 6, place: "A2", price: "49,90" }] });
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "1 variação salva, 6 peças");
  assert.deepEqual(stock("CAP-002"), [1]);
});

test("a mesma capa de novo oferece entrada no SKU que já existe", async () => {
  const d = box(p);
  await batch(p, {
    fits: ["iPhone 15"],
    style: " CLASSICA",
    material: "Silicone",
    finish: "FOSCO",
    lines: [{ color: "preta", print: "FLORAL 02", qty: 1, place: "A2", price: "59,90" }],
  });
  assert.match(await d.innerText(), /Já existe em CAP-002/);
  assert.equal(await d.getByRole("button", { name: "Confirmar e salvar" }).isDisabled(), true);
  await d.getByRole("checkbox", { name: /Dar entrada de 1 nele/ }).check();
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "1 peça");
  assert.deepEqual(stock("CAP-002"), [2]);
  assert.equal(sql("select price from variants where sku = 'CAP-002'"), "49.90", "o preço não muda sem querer");
});

test("editar a descrição não mexe no saldo nem no SKU", async () => {
  const d = box(p);
  const moves = sql("select count(*) from movements where sku = 'CAP-002'");
  await search(p, "CAP-002");
  await p.locator(".stock-row").click();
  await d.getByRole("button", { name: "Editar descrição" }).click();
  await d.locator("details.more summary").click();
  await d.getByLabel("Tema").fill("flores");
  await d.getByLabel("Custo (R$)").fill("12,00");
  await d.locator("input[type=file]").setInputFiles({ name: "floral.png", mimeType: "image/png", buffer: Buffer.from(await picture(p, "#d36")) });
  await d.locator(".photos-field .photo").waitFor();
  await d.getByRole("button", { name: "Salvar" }).click();
  await toast(p, "O saldo não mudou");
  assert.deepEqual(stock("CAP-002"), [2]);
  assert.equal(sql("select count(*) from movements where sku = 'CAP-002'"), moves);
  assert.equal(await p.locator(".stock-row .photo").count(), 1, "a foto da estampa aparece na lista");
  await shut(p);
});

test("2. uma capa para dois aparelhos: nas duas buscas, contada uma vez", async () => {
  const d = box(p);
  const total = async () => {
    await search(p, "");
    return +(await p.locator(".count p").innerText()).match(/^(\d+)/)[1];
  };
  const was = await total();
  await batch(p, { fits: ["iPhone 13", "iPhone 14"], style: "Fina", material: "TPU", lines: [{ color: "Azul", qty: 7, place: "C1", price: "39,90", sku: "CAP-1314" }] });
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "7 peças");
  assert.equal(await total(), was + 7);
  for (const m of ["iphone 13 azul", "iphone 14 azul"]) {
    await search(p, m);
    assert.deepEqual(await rows(p), ["Capa fina para iPhone 13 e iPhone 14 | TPU azul fosco · lisa = 7"], m);
  }
  await search(p, "iphone 14 pro azul");
  assert.deepEqual(await rows(p), []);
});

test("3. última peça para dois vendedores; reserva, cancelamento e devolução uma vez só", async () => {
  const d = box(p);
  await batch(p, { fits: ["iPhone 12"], style: "Fina", material: "TPU", lines: [{ color: "Rosa", qty: 1, place: "C1", price: "39,90", sku: "CAP-ULT" }] });
  await d.getByRole("button", { name: "Confirmar e salvar" }).click();
  await toast(p, "1 peça");
  const q = await counter(clerk);
  for (const x of [p, q]) {
    await search(x, "CAP-ULT");
    await x.locator(".stock-row").click();
    await box(x).getByRole("button", { name: "Dar baixa" }).click();
  }
  await Promise.all([p, q].map((x) => box(x).getByRole("button", { name: "Registrar venda" }).click()));
  await Promise.all(
    [p, q].map((x) =>
      x
        .locator(".toast[data-on=true]")
        .filter({ hasText: /Venda registrada|Não há saldo/ })
        .waitFor(),
    ),
  );
  const said = await Promise.all([p, q].map((x) => x.locator(".toast").innerText()));
  assert.equal(said.filter((s) => s.includes("Venda registrada")).length, 1, said.join(" / "));
  assert.deepEqual(stock("CAP-ULT"), [0]);
  assert.equal(sql("select count(*) from movements where sku = 'CAP-ULT' and kind = 'venda'"), "1");
  assert.equal(await q.getByText("Custo").count(), 0, "o balcão não vê custo");
  await q.context().close();

  // a cliente devolve
  await d.locator(".history summary").click();
  await d.getByRole("button", { name: /Registrar devolução/ }).click();
  await d.getByRole("button", { name: /Confirmar: 1 peça volta/ }).click();
  await toast(p, "Devolução registrada");
  assert.deepEqual(stock("CAP-ULT"), [1]);
  await d.getByText("Devolução", { exact: false }).first().waitFor();
  assert.equal(await d.getByRole("button", { name: /Registrar devolução/ }).count(), 0, "a mesma venda não volta duas vezes");

  // reserva cancelada, e outra que vira venda
  const book = async () => {
    await d.getByRole("button", { name: "Reservar", exact: true }).click();
    await d.getByLabel("Cliente").fill("Ana");
    await d.locator(".move").getByRole("button", { name: "Reservar" }).click();
    await toast(p, "em reserva");
    assert.deepEqual(stock("CAP-ULT"), [0]);
  };
  await book();
  await d.getByRole("button", { name: "Cancelar reserva" }).click();
  await d.getByRole("button", { name: "Confirmar: cancelar" }).click();
  await toast(p, "Reserva cancelada");
  assert.deepEqual(stock("CAP-ULT"), [1]);
  await book();
  await d.getByRole("button", { name: "Vender", exact: true }).click();
  await d.getByRole("button", { name: "Confirmar venda" }).click();
  await toast(p, "Venda registrada");
  assert.deepEqual(stock("CAP-ULT"), [0]);
  assert.equal(sql("select coalesce(sum(qty), 0) from stock_levels where sku = 'CAP-ULT'"), "0");
  assert.equal(sql("select count(*) from movements where sku = 'CAP-ULT' and kind = 'venda'"), "2");
  await shut(p);
});

test("transferir e ajustar: o total da loja só muda com motivo", async () => {
  const d = box(p);
  await search(p, "CAP-001");
  await p.locator(".stock-row").click();
  await d.getByRole("button", { name: "Transferir" }).click();
  await d.getByLabel("Quantidade").fill("2");
  await d.getByLabel("Para").fill("B1");
  await d.locator(".move").getByRole("button", { name: "Transferir" }).click();
  await toast(p, "2 peças de A1 para B1");
  assert.deepEqual(stock("CAP-001"), [5]);
  assert.match((await d.locator(".levels").innerText()).replace(/\s+/g, " "), /A1 3 B1 2/);
  await d.getByRole("button", { name: "Ajustar" }).click();
  await d.getByLabel("Quantas peças há neste local").fill("4");
  await d.getByLabel("Local", { exact: true }).fill("A1");
  await d.getByRole("button", { name: "Salvar contagem" }).click();
  assert.deepEqual(stock("CAP-001"), [5], "sem motivo o navegador não envia");
  await d.getByLabel("Motivo").fill("contagem de sábado");
  await d.getByRole("button", { name: "Salvar contagem" }).click();
  await toast(p, "Contagem salva");
  assert.deepEqual(stock("CAP-001"), [6]);
  await d.locator(".history summary").click();
  assert.match(await d.locator(".history").innerText(), /Ajuste\s*\+1[\s\S]*dono@exemplo\.test[\s\S]*contagem de sábado/);
  await shut(p);
});

/** entrada de um seminovo pela tela */
const receive = async (p, { model, gb, color, n, health, price, photo, mark }) => {
  const d = box(p);
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await d.getByRole("button", { name: "Celular" }).click();
  await d.getByLabel("Modelo", { exact: true }).fill(model);
  await d.getByRole("radio", { name: gb }).check();
  await d.getByRole("radio", { name: new RegExp(`^${color}`) }).check();
  const ask = d.getByRole("checkbox", { name: /Conferi na caixa/ });
  if (await ask.count()) await ask.check();
  await d.getByRole("radio", { name: "Seminovo" }).check();
  await d.getByLabel("IMEI 1").fill(imei(n));
  await d.getByLabel("Local", { exact: true }).fill("V1");
  await d.getByLabel("Preço só deste aparelho").fill(price);
  await d.getByRole("radio", { name: "Medido" }).check();
  await d.getByLabel("Saúde (%)").fill(String(health));
  await d.locator(".checks label").filter({ hasText: /^Tela/ }).locator("select").selectOption("aprovado");
  await d.getByLabel("Tampa").fill(mark);
  await d.locator("input[type=file]").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.from(await picture(p, photo)) });
  await d.locator(".photos-field .photo").waitFor();
  await d.getByRole("button", { name: "Dar entrada" }).click();
  await toast(p, "Aparelho na loja");
};

test("4. capacidades de fábrica: 1 TB só no Pro", async () => {
  const d = box(p);
  await search(p, "");
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await d.getByRole("button", { name: "Celular" }).click();
  await d.getByLabel("Modelo", { exact: true }).fill("iphone 15");
  await d.getByRole("radio", { name: "128 GB" }).waitFor();
  assert.equal(await d.getByRole("radio", { name: "1 TB" }).count(), 0);
  await d.getByLabel("Modelo", { exact: true }).fill("iphone 15 pro");
  assert.equal(await d.getByRole("radio", { name: "1 TB" }).count(), 1);
  // IMEI com dígito trocado não passa
  await d.getByRole("radio", { name: "1 TB" }).check();
  await d.getByLabel("IMEI 1").fill("123456789012345");
  assert.match(await d.innerText(), /O número não confere/);
  await shut(p);
  await d.getByRole("button", { name: "Sair sem salvar" }).click();
});

test("5. dois seminovos iguais de fábrica, cada um com a sua condição", async () => {
  await receive(p, { model: "iPhone 15", gb: "128 GB", color: "Preto", n: 871, health: 87, price: "2.799", photo: "#a33", mark: "risco na tampa" });
  assert.match(await box(p).innerText(), /AP-00001/);
  await shut(p);
  await receive(p, { model: "iPhone 15", gb: "128 GB", color: "Preto", n: 941, health: 94, price: "2.999", photo: "#3a3", mark: "sem marcas" });
  await shut(p);
  const sku = sql("select sku from units where code = 'AP-00001'");
  assert.equal(sql("select sku from units where code = 'AP-00002'"), sku);
  assert.deepEqual(stock(sku), [2]);

  const c = await open("/catalogo#iphone-15");
  const f = box(c);
  await f.getByRole("radio", { name: /AP-00001/ }).check();
  assert.match(await f.innerText(), /87% de saúde[\s\S]*risco na tampa/);
  assert.match(await f.locator(".big-price").innerText(), /2\.799/);
  const one = await f.locator(".sheet-stage .photo").getAttribute("src");
  await f.getByRole("radio", { name: /AP-00002/ }).check();
  assert.match(await f.innerText(), /94% de saúde[\s\S]*sem marcas/);
  assert.match(await f.locator(".big-price").innerText(), /2\.999/);
  assert.notEqual(await f.locator(".sheet-stage .photo").getAttribute("src"), one, "foto e preço mudam juntos");
  assert.match(c.url(), /#iphone-15\/ap-00002$/);
  await c.context().close();

  // vende o de 87%
  const d = box(p);
  await search(p, imei(871));
  assert.equal((await rows(p)).length, 1, "o IMEI lido acha o aparelho");
  await p.locator(".stock-row").click();
  await d.getByRole("button", { name: "Dar baixa" }).click();
  await d.getByRole("button", { name: "Vender AP-00001" }).click();
  await toast(p, "AP-00001 vendido");
  await shut(p);
  assert.deepEqual(stock(sku), [1]);
  const later = await open("/catalogo#iphone-15/ap-00001");
  assert.match(await box(later).innerText(), /não está mais disponível/);
  assert.equal(await box(later).getByText("AP-00001").count(), 0);
  assert.match(await box(later).innerText(), /94% de saúde/);
  await later.context().close();

  // o vendido ainda é encontrado, e volta como o mesmo aparelho
  await search(p, imei(871));
  await p.getByRole("button", { name: /já saíram/ }).click();
  await p.getByRole("button", { name: "AP-00001: vendido" }).click();
  await d.getByRole("button", { name: "Registrar volta à loja" }).click();
  await d.getByLabel("Para").fill("V1");
  await d.getByRole("button", { name: "Registrar volta", exact: true }).click();
  await toast(p, "voltou, em conferência");
  await shut(p);
  assert.equal(sql("select count(*) from units"), "2");
  assert.deepEqual(stock(sku), [1], "em conferência ainda não vende");
});

test("6. saldo genérico de 40: identificar 12 deixa 28, sem duplicar", async () => {
  sql("update to_classify set qty = 40, demo = false where sku = 'capinha-de-silicone'");
  const d = box(p);
  await p.reload();
  await p.getByRole("button", { name: /Capinha de silicone/ }).click();
  await p.locator(".stock-row").filter({ hasText: "a identificar" }).first().click();
  assert.match(await d.innerText(), /40 a identificar/);
  await d.getByRole("button", { name: "Identificar peças" }).click();
  await d.locator(".fit-add input").fill("iPhone 16");
  await d.getByRole("button", { name: "Somar modelo" }).click();
  await d.getByLabel("Como o encaixe foi confirmado?").selectOption("conferencia");
  await d.getByLabel("Tipo", { exact: true }).fill("Clássica");
  await d.getByLabel("Material").fill("Silicone");
  await write(d, [
    { color: "Preta", qty: 8, place: "D1" },
    { color: "Azul", qty: 4, place: "D1" },
  ]);
  assert.match(await d.innerText(), /A identificar: 40\. Nestas linhas: 12\. Vão sobrar: 28\./);
  await d.getByRole("button", { name: "Conferir antes de salvar" }).click();
  // clique duplo de propósito
  await d.getByRole("button", { name: "Confirmar e salvar" }).dblclick();
  await toast(p, "Faltam identificar 28");
  assert.equal(sql("select qty from to_classify where sku = 'capinha-de-silicone'"), "28");
  assert.equal(sql("select sum(stock) from variants where product_id = 'capinha-de-silicone'"), "12");
  // o que falta identificar não vira cor confirmada no site
  const c = await open("/catalogo#capinha-de-silicone");
  assert.match(await box(c).innerText(), /Capa clássica para iPhone 16/);
  await c.context().close();
});

test("7. site: busca, links antigos, comparador, QR Code, WhatsApp e nada interno nas respostas", async () => {
  const c = await open("/catalogo");
  const d = box(c);
  const names = () => c.locator("#lista li").evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, " ")));
  await c.getByRole("searchbox").fill("capinha iphone 15 clássica FLORAL");
  await c.waitForTimeout(200);
  const list = (await names()).filter((x) => /Floral/.test(x));
  assert.equal(list.length, 2, list.join(" / "));
  assert.ok(list.every((x) => /para iPhone 15 /.test(x)));

  // cada link em página limpa, como quem lê o QR Code
  const link = async (hash) => {
    await c.goto("about:blank");
    await c.goto(`${base}/catalogo${hash}`);
  };
  // link antigo do produto, link de variação e link de quem já esgotou
  await link("#iphone-13");
  assert.match(await d.getByRole("heading", { level: 2 }).innerText(), /iPhone 13/);
  await link("#capa-classica/cap-002");
  assert.match(await d.innerText(), /silicone preto fosco · Floral 02/);
  const wa = decodeURIComponent(await d.locator('a[href*="wa.me"]').first().getAttribute("href"));
  assert.match(wa, /Capa clássica para iPhone 15 · silicone preto fosco · Floral 02 \(CAP-002\), que vi no site por R\$\s49,90/);
  assert.ok((await d.locator(".sheet-stage .photo").getAttribute("src")).includes("/fotos/"), "a foto é a da arte");
  const drawn = (v) =>
    encode(v, { ecc: "M", border: 2 })
      .data.flatMap((r, y) => r.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")))
      .join("");
  assert.equal(await d.locator(".qr path").getAttribute("d"), drawn(`${site}/catalogo#capa-classica/cap-002`));

  // Leve junto: só o que serve no modelo exato e tem saldo
  await link("#iphone-15");
  const also = await d.locator(".also").innerText();
  assert.match(also, /Capa clássica para iPhone 15/);
  assert.doesNotMatch(also, /iPhone 15 Pro|iPhone 16/);
  const said = decodeURIComponent(await d.locator('a[href*="wa.me"]').first().getAttribute("href"));
  assert.match(said, /iPhone 15 128 GB · Preto \(seminovo, aparelho AP-00002, bateria em 94%\)/);
  await d.getByRole("button", { name: "Fechar" }).click();

  // comparador usa a configuração escolhida
  await c.getByRole("searchbox").fill("iphone 15");
  for (const n of ["iPhone 15", "iPhone 15 Pro"]) await c.getByRole("checkbox", { name: new RegExp(`Comparar ${n}$`) }).check({ force: true });
  await c.getByRole("button", { name: /^Comparar/ }).click();
  const v = box(c);
  await v.getByLabel("Versão do iPhone 15", { exact: true }).selectOption({ label: "128 GB · Preto" });
  const table = await v.innerText();
  assert.match(table, /A16 Bionic/);
  assert.match(table, /A17 Pro/);
  assert.match(table, /2\.999/);

  const sent = moves();
  assert.ok(c.bodies.length > 1);
  const all = c.bodies.join("\n") + (await c.content());
  for (const secret of [imei(871), imei(941), "unit_codes", "unit_costs", "variant_costs", "variant_details", "supplier", "customer_says", "movements", owner, clerk, '"cost"'])
    assert.ok(!all.includes(secret), secret);
  assert.equal(moves(), sent, "abrir link, QR ou WhatsApp não movimenta estoque");
  assert.deepEqual(c.wrong, []);
  await c.context().close();
});
const moves = () => sql("select count(*) from movements");

test("fichas: código do fabricante, preenchimento verificado e diferença antes de trocar", async () => {
  const d = box(p);
  const weight = () => sql("select specs ->> 'weight' from phone_models where id = 'iphone-15'");
  await p.goto(`${p.url().split("#")[0]}#fichas`);
  await p.getByRole("searchbox").fill("sm-a176b");
  await p.waitForTimeout(150);
  assert.match(await p.locator(".model-list").innerText(), /Galaxy A17 5G/);
  // a loja troca um dado e diz de onde veio
  await p.getByRole("searchbox").fill("iPhone 15");
  await p.locator(".model-list").getByText("iPhone 15", { exact: true }).click();
  await d.getByLabel(/^Peso/).fill("172");
  await d.getByLabel("De onde veio este dado?").fill("Balança da loja");
  await d.getByRole("button", { name: "Salvar" }).click();
  await toast(p, "Ficha iPhone 15 salva");
  assert.equal(weight(), "172");
  assert.match(sql("select fields ->> 'weight' from model_evidence where model_id = 'iphone-15'"), /Balança da loja/);
  // a ficha verificada não passa por cima: mostra a diferença e espera a escolha
  await p.getByRole("button", { name: "Comparar com as verificadas" }).click();
  await d.getByText("172", { exact: false }).first().waitFor();
  assert.match(await d.innerText(), /iPhone 15[\s\S]*172[\s\S]*171/);
  assert.equal(weight(), "172");
  await d.getByRole("button", { name: "Manter tudo como está" }).click();
  assert.equal(weight(), "172");
  await p.goto(`${p.url().split("#")[0]}#estoque`);
});

for (const [name, size] of [
  ["celular", phone],
  ["computador", desk],
])
  test(`8. cadastro, pesquisa e baixa no ${name}, sem estourar a largura`, async () => {
    const x = await counter(clerk, size);
    const d = box(x);
    const model = size === phone ? "Galaxy A17 5G" : "Redmi Note 15";
    assert.ok(await inside(x));
    await batch(x, { fits: [model], style: "Carteira", material: "Couro sintético", finish: "texturizado", lines: [{ color: "Marrom", qty: 2, place: "E1", price: "59,90" }] });
    assert.ok(await inside(x));
    await d.getByRole("button", { name: "Confirmar e salvar" }).click();
    await toast(x, "2 peças");
    await search(x, `${model} marrom`);
    assert.equal((await rows(x)).length, 1);
    assert.ok(await inside(x));
    await x.locator(".stock-row").click();
    await d.getByRole("button", { name: "Dar baixa" }).click();
    assert.ok(await inside(x));
    await d.getByRole("button", { name: "Registrar venda" }).click();
    await toast(x, "Venda registrada");
    await shut(x);
    assert.match((await rows(x))[0], /= 1$/);
    for (const tab of ["Produtos", "Fichas técnicas", "Ofertas", "Garantias", "Mais vistos", "Ajustes"]) {
      await x.getByRole("link", { name: tab, exact: true }).click();
      await x.getByRole("heading", { name: tab, level: 1 }).waitFor();
      assert.ok(await inside(x), tab);
    }
    assert.deepEqual(x.wrong, []);
    await x.context().close();
  });
