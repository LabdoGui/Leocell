/** Planos de celular: valores do cartaz da loja, número trazido ou novo e o pedido pelo WhatsApp. */
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { base, close, desk, inside, open, phone } from "./apoio.mjs";

after(close);

const poster = [
  ["Lite", 12, 7, "47,99", "Skeelo Light", false],
  ["Pro", 20, 15, "64,99", "Skeelo Regular", true],
  ["Master", 35, 30, "79,99", "Skeelo Regular", true],
  ["Infinity", 55, 50, "99,99", "Skeelo Regular", true],
];
const plain = (t) => t.replace(/\s+/g, " ");

for (const [name, size] of [
  ["computador", desk],
  ["celular", phone],
])
  test(`os quatro planos do cartaz, com número trazido e com número novo, no ${name}`, async () => {
    const p = await open("/planos", size);
    const check = async (bring) => {
      for (const [plan, all, own, price, skeelo, waze] of poster) {
        const li = p.locator(`#${plan.toLowerCase()}`);
        const gb = bring ? all : own;
        const text = plain(await li.innerText());
        assert.ok(text.includes(`Leo Cell ${plan}`) && text.includes(`${gb} GB de internet`) && text.includes(`R$ ${price}`) && text.includes(skeelo), text);
        assert.equal(text.includes(`${own} GB do plano e 5 GB por trazer o número`), bring);
        assert.equal(text.includes("Waze"), waze);
        assert.equal((await li.locator(".sim .d-glyph").textContent()).trim(), String(gb));
        const link = new URL(await li.getByRole("link").getAttribute("href"));
        assert.equal(link.pathname, "/554936222893");
        const ask = plain(link.searchParams.get("text"));
        assert.ok(ask.includes(`Leo Cell ${plan}, de ${gb} GB, por R$ ${price}.`) && ask.includes(bring ? "Vou trazer meu número" : "Quero um número novo"), ask);
      }
    };
    await check(true);
    await p.getByRole("radio", { name: "Quero um novo" }).click();
    await check(false);
    assert.ok(await inside(p));
    assert.deepEqual(p.wrong, []);
    await p.context().close();
  });

test("o cabeçalho leva aos planos, e os três caminhos cabem no celular estreito", async () => {
  const p = await open("/catalogo", { ...phone, viewport: { width: 320, height: 640 } });
  assert.ok(await inside(p));
  await p.getByRole("navigation").getByRole("link", { name: "Planos" }).click();
  await p.waitForURL(`${base}/planos`);
  await p.getByRole("heading", { level: 1, name: "Fale à vontade." }).waitFor();
  assert.ok(await inside(p));
  await p.context().close();
});
