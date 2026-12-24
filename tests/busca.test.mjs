/** Busca, título e textos do site. Sem banco: npm run test:site */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({ resolve: (path, context, next) => next(/^\.\/[\w-]+$/.test(path) ? `${path}.ts` : path, context) });
const { designFits, matches, options, pickModel, readQuery, tidy, words } = await import("../src/lib/find.ts");
const { describe } = await import("../src/lib/goods.ts");

const models = ["iPhone 15", "iPhone 15 Plus", "iPhone 15 Pro", "iPhone 15 Pro Max", "Galaxy A17", "Galaxy A17 5G", "Galaxy S26", "Galaxy S26+"].map((name) => ({
  id: name,
  name,
}));
const lists = { style: ["Clássica", "Com tampa", "Reforçada"], color: ["Preta", "Azul", "Azul-marinho"], print: ["Floral 02", "Floral 03", "Onça"] };
const exact = (q) => pickModel(q, models).ids;

test("modelo exato: base, Plus, Pro, Pro Max, 4G e 5G não se misturam", () => {
  assert.deepEqual(exact("iPhone 15 preta floral"), ["iPhone 15"]);
  assert.deepEqual(exact("capa IPHONE 15 PRO"), ["iPhone 15 Pro"]);
  assert.deepEqual(exact("iphone 15 pro max lisa"), ["iPhone 15 Pro Max"]);
  assert.deepEqual(exact("galaxy a17 5g"), ["Galaxy A17 5G"]);
  assert.deepEqual(exact("galaxy a17"), ["Galaxy A17"]);
  assert.deepEqual(exact("galaxy s26+"), ["Galaxy S26+"]);
  assert.deepEqual(exact("capa preta"), []);
});

test("a busca do balcão vira filtros, e a estampa troca sem apagar o resto", () => {
  assert.deepEqual(readQuery("iPhone 15 preta floral", models, lists), { models: ["iPhone 15"], style: "", color: "Preta", design: "~floral", rest: [] });
  assert.deepEqual(readQuery("capinha classica iphone 15  PRETO Floral 02", models, lists), {
    models: ["iPhone 15"],
    style: "Clássica",
    color: "Preta",
    design: "Floral 02",
    rest: ["capinha"],
  });
  assert.deepEqual(readQuery("azul marinho lisa", models, lists), { models: [], style: "", color: "Azul-marinho", design: "Lisa", rest: [] });
  const floral = { design: "estampada", print: "Floral 02" };
  assert.ok(designFits("~floral", floral) && designFits("floral 02", floral) && designFits("Estampada", floral));
  assert.ok(!designFits("Lisa", floral) && !designFits("Floral 03", floral));
  assert.ok(designFits("Lisa", { design: "lisa" }));
});

test("acento, caixa, espaço e masculino ou feminino não atrapalham; número é inteiro", () => {
  assert.ok(matches("Capa clássica para iPhone 15 · silicone preto fosco · lisa", words("  CLASSICA preta ")));
  assert.ok(matches("Onça-pintada", words("onca")));
  assert.ok(matches("iPhone 15 256 GB", words("256gb")));
  assert.ok(!matches("iPhone 150", words("15")));
  assert.ok(!matches("Floral 02", words("floral 2")));
});

test("lista personalizada não repete a mesma opção escrita de outro jeito", () => {
  assert.deepEqual(options(["Clássica"], ["classica ", "Origami", null, "ORIGAMI"]), ["Clássica", "Origami"]);
  assert.equal(tidy(" clássica", ["Clássica"]), "Clássica");
  assert.equal(tidy("com  aba", []), "Com aba");
});

test("título legível com o que diferencia a capa", () => {
  const title = (a, color, fits) => Object.values(describe("Capinhas", "x", a, color, fits)).join(" · ");
  const floral = { style: "Clássica", material: "Silicone", finish: "Fosco", design: "estampada", print: "Floral 02" };
  assert.equal(title(floral, "Preta", ["iPhone 15"]), "Capa clássica para iPhone 15 · silicone preto fosco · Floral 02");
  assert.equal(title({ ...floral, design: "lisa" }, "Preta", ["iPhone 13", "iPhone 14"]), "Capa clássica para iPhone 13 e iPhone 14 · silicone preto fosco · lisa");
  assert.equal(
    title({ style: "Fina", material: "TPU", clarity: "Transparente", design: "lisa" }, "Azul", ["iPhone 15"]),
    "Capa fina para iPhone 15 · TPU azul transparente · lisa",
  );
  assert.equal(title({ style: "Fina", material: "TPU", clarity: "Transparente", design: "lisa" }, "Incolor", ["iPhone 15"]), "Capa fina para iPhone 15 · TPU transparente · lisa");
});
