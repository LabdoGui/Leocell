/** Cadastro de produto: lista de marcas, marca escrita à mão e o similar (paralelo), até a vitrine. */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fresh, member, sql } from "../../supabase/tests/apoio.mjs";
import { box, close, counter, desk, inside, open, phone, toast } from "./apoio.mjs";

const owner = "dono@exemplo.test";
const shots = process.env.FOTOS;
const shoot = async (p, name) => shots && (await p.waitForTimeout(900), await p.screenshot({ path: `${shots}/${name}.png` }));
let p;
before(async () => {
  fresh();
  await member(owner, { owner: true });
  p = await counter(owner);
  await p.getByRole("link", { name: "Produtos", exact: true }).click();
});
after(close);

// a lista fica dentro do rótulo: procura pelo nome que o leitor de tela diz
const brandOf = (d) => d.getByRole("combobox", { name: "Marca", exact: true });
const start = async (x) => {
  await x.getByRole("button", { name: "Cadastrar produto" }).click();
  return box(x);
};
const describe = async (d, { name, gb = "128", price }) => {
  await d.getByLabel("Nome", { exact: true }).fill(name);
  await d.getByLabel("Tela (polegadas)").fill("6,5");
  await d.getByLabel("Câmera (MP)").fill("13");
  await d.getByLabel("Armazenamento").selectOption(gb);
  await d.getByLabel("Preço (R$)").fill(price);
  await d.getByRole("button", { name: "Salvar" }).click();
};

test("a lista mostra todas as marcas, sem nenhuma escolhida, e as fichas acompanham a marca", async () => {
  const d = await start(p);
  const brand = brandOf(d);
  assert.equal(await brand.inputValue(), "");
  const names = await brand.locator("option").allInnerTexts();
  for (const b of ["Apple (iPhone)", "Xiaomi (Redmi e Poco)", "Realme", "Infinix", "Jovi (vivo no Brasil)", "Similar (paralelo)", "Positivo", "Nothing", "ZTE"])
    assert.ok(names.includes(b), b);
  assert.ok(names.length > 60);
  assert.equal(new Set(names.map((n) => n.toLowerCase())).size, names.length, "nenhuma repetida");
  await brand.selectOption("Motorola");
  const sheets = await d.getByLabel("Ficha técnica").locator("option").allInnerTexts();
  assert.ok(sheets.length > 10 && sheets.slice(1).every((s) => s.startsWith("Motorola ")));
  await d.getByLabel("Ficha técnica").selectOption({ label: "Motorola Moto G06" });
  assert.equal(await d.getByLabel("Nome", { exact: true }).inputValue(), "Moto G06");
  await brand.selectOption("Similar");
  assert.equal(await d.getByLabel("Ficha técnica").count(), 0, "similar não leva a ficha da marca");
  assert.equal(await d.getByLabel("Nome", { exact: true }).inputValue(), "", "nem o nome");
  assert.equal(await d.getByLabel("Bateria (mAh)").inputValue(), "", "nem os dados");
  await d.getByText("selo da Anatel").waitFor();
  await shoot(p, "cadastro-similar");
  await describe(d, { name: "Smartphone Android Similar", price: "599" });
  await toast(p, "Smartphone Android Similar cadastrado");
  assert.equal(sql("select brand || '|' || coalesce(model_id, 'sem ficha') from products where id = 'smartphone-android-similar'"), "Similar|sem ficha");
});

test("marca fora da lista é escrita uma vez e passa a aparecer; Redmi vira Xiaomi", async () => {
  let d = await start(p);
  await brandOf(d).selectOption("outra");
  await d.getByLabel("Nome da marca").fill("redmi");
  await d.getByLabel("Nome", { exact: true }).click();
  assert.equal(await brandOf(d).inputValue(), "Xiaomi");
  await brandOf(d).selectOption("outra");
  await d.getByLabel("Nome da marca").fill("Marca Nova");
  await describe(d, { name: "Modelo Um", price: "700" });
  await toast(p, "Modelo Um cadastrado");
  d = await start(p);
  await brandOf(d).selectOption("Marca Nova");
  await d.getByRole("button", { name: "Fechar" }).click();
  await d.getByRole("button", { name: "Sair sem salvar" }).click();
  await d.waitFor({ state: "detached" });
});

test("acessório similar guarda a procedência sem perder a descrição", async () => {
  let d = await start(p);
  await d.getByRole("radio", { name: "Acessório" }).check();
  await d.getByLabel("Categoria").selectOption("Carga");
  await d.getByLabel("Nome", { exact: true }).fill("Carregador de parede");
  await d.getByLabel("Original ou similar").selectOption("Similar");
  await d.getByLabel("Descrição curta").fill("20 W, USB-C");
  await d.getByLabel("Preço (R$)").fill("39,90");
  await shoot(p, "acessorio-similar");
  await d.getByRole("button", { name: "Salvar" }).click();
  await toast(p, "Carregador de parede cadastrado");
  assert.equal(sql("select note from products where id = 'carregador-de-parede'"), "Similar. 20 W, USB-C");
  await p.getByRole("searchbox").fill("carregador de parede");
  await p.getByRole("button", { name: /Abrir ficha de Carregador de parede/ }).click();
  d = box(p);
  assert.equal(await d.getByLabel("Original ou similar").inputValue(), "Similar");
  assert.equal(await d.getByLabel("Descrição curta").inputValue(), "20 W, USB-C");
  assert.deepEqual(p.wrong, []);
});

for (const [name, size] of [
  ["celular", phone],
  ["computador", desk],
])
  test(`o cliente vê o similar à parte e avisado, no ${name}`, async () => {
    const c = await open("/catalogo", size);
    await c.getByText("Similar", { exact: true }).first().waitFor();
    assert.ok(await inside(c));
    await shoot(c, `vitrine-${name}`);
    await c.goto(`${c.url().split("#")[0]}#smartphone-android-similar`);
    await box(c).getByText("não é um aparelho original").waitFor();
    assert.ok(await inside(c));
    await shoot(c, `similar-${name}`);
    await c.goto(`${c.url().split("#")[0]}#carregador-de-parede`);
    await box(c).getByText("feito por outro fabricante").waitFor();
    await c.goto(`${c.url().split("#")[0]}#moto-g06`);
    await box(c).getByRole("heading", { name: "Moto G06" }).waitFor();
    assert.match(await box(c).innerText(), /R\$\s*779/);
    await shoot(c, `g06-${name}`);
    await box(c).getByRole("button", { name: "Fechar" }).click();
    await c.getByRole("searchbox").fill("paralelo");
    await c.waitForTimeout(200);
    const text = await c.locator("main").innerText();
    assert.match(text, /Smartphone Android Similar/);
    assert.match(text, /Carregador de parede/);
    assert.ok(!/Moto G06/.test(text));
    assert.deepEqual(c.wrong, []);
    await c.context().close();
  });
