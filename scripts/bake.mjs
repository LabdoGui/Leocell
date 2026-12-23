/**
 * Fotografa a cena 3D para gerar as imagens da versão leve e da vitrine.
 * Uso: `npm run dev` em um terminal e `npm run bake [filtro]` em outro.
 * O filtro é um trecho do nome: `npm run bake dentro`, `npm run bake compacto`.
 * Requer Playwright, que não é dependência do projeto.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = process.env.BASE ?? "http://localhost:3000";
const out = process.env.OUT ?? "public/stills";
const only = process.argv[2];
mkdirSync(out, { recursive: true });

const frame = (name, pose) => [
  { name: `${name}-largo`, q: `pose=${pose}`, w: 1600, h: 900 },
  { name: `${name}-alto`, q: `pose=${pose}`, w: 1000, h: 1720 },
];
const jobs = [
  // os três mundos da abertura
  ...[0, 1, 2].flatMap((i) => frame(`mundo-${i}`, i)),
  // aparelho fechado e as seis partes
  ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => frame(`dentro-${i}`, 3 + i)),
  // formatos do estúdio em cada acabamento, com fundo transparente
  ...["classico", "dobravel", "compacto"].flatMap((slug, m) =>
    [0, 1, 2, 3].flatMap((c) =>
      ["frente", "verso", ...(m === 1 ? ["fechado"] : [])].map((side) => ({
        name: `estudio-${slug}-${c}-${side}`,
        q: `formato=${m}&cor=${c}&so=${side}${side === "fechado" ? "&dobra=1" : ""}`,
        w: 760,
        h: 1000,
      })),
    ),
  ),
].filter((j) => !only || j.name.includes(only));

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const shoot = async (j) => {
  const page = await browser.newPage({ viewport: { width: j.w, height: j.h } });
  page.on("pageerror", (e) => console.error(j.name, e.message));
  page.on("console", (m) => m.type() === "error" && console.error(j.name, m.text().slice(0, 400)));
  await page.goto(`${base}/foto?${j.q}`);
  await page.waitForSelector('[data-shot="ok"]', { timeout: 90_000 });
  const data = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/webp", 0.86));
  const { writeFile } = await import("node:fs/promises");
  await writeFile(`${out}/${j.name}.webp`, Buffer.from(data.split(",")[1], "base64"));
  console.log("ok", j.name);
  await page.close();
};
// quatro abas por vez: a cena roda em software aqui
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    for (let j; (j = jobs.shift()); ) await shoot(j);
  }),
);
await browser.close();
