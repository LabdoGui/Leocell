/**
 * Fotografa a cena 3D para gerar as imagens da versão leve e da vitrine.
 * Uso: `npm run dev` em um terminal e `npm run bake` em outro.
 * Requer Playwright, que não é dependência do projeto.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const base = process.env.BASE ?? "http://localhost:3000";
const out = process.env.OUT ?? "public/stills";
const only = process.argv[2];
mkdirSync(out, { recursive: true });

const jobs = [0, 1, 2].flatMap((i) => [
  { name: `mundo-${i}-largo`, q: `mundo=${i}`, w: 1600, h: 900 },
  { name: `mundo-${i}-alto`, q: `mundo=${i}`, w: 1000, h: 1720 },
  { name: `vitrine-${i}`, q: `vitrine=${i}`, w: 760, h: 1000 },
]);

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
await Promise.all(
  jobs
    .filter((j) => !only || j.name.includes(only))
    .map(async (j) => {
      const page = await browser.newPage({ viewport: { width: j.w, height: j.h } });
      page.on("pageerror", (e) => console.error(j.name, e.message));
      page.on("console", (m) => m.type() === "error" && console.error(j.name, m.text().slice(0, 400)));
      await page.goto(`${base}/estudio?${j.q}`);
      await page.waitForSelector('[data-shot="ok"]', { timeout: 90_000 });
      const data = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/webp", 0.86));
      const { writeFile } = await import("node:fs/promises");
      await writeFile(`${out}/${j.name}.webp`, Buffer.from(data.split(",")[1], "base64"));
      console.log("ok", j.name);
      await page.close();
    }),
);
await browser.close();
