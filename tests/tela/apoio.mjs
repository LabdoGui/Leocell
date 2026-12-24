/**
 * Abre o site já montado (pasta out/) num navegador de verdade, ligado ao Supabase local.
 * Antes: supabase start e, com o endereço e a chave locais nas variáveis, npm run build (docs/estoque.md).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { pass, url } from "../../supabase/tests/apoio.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = "out";
const chunks = join(root, "_next/static/chunks");
if (!existsSync(chunks) || !readdirSync(chunks).some((f) => f.endsWith(".js") && readFileSync(join(chunks, f), "utf8").includes(url)))
  throw new Error("Monte o site com o banco local antes: veja docs/estoque.md. Este teste nunca usa o banco da loja.");

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer((q, r) => {
  let p = join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (p.endsWith("/")) p += "index.html";
  if (!extname(p)) p += ".html";
  if (!existsSync(p)) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": types[extname(p)] ?? "application/octet-stream" }).end(readFileSync(p));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
export const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
export const close = async () => {
  await browser.close();
  server.close();
};

export const desk = { viewport: { width: 1366, height: 850 } };
export const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
/** página nova; junta os erros da tela e tudo o que o banco respondeu */
export const open = async (path, size = desk) => {
  const context = await browser.newContext({ ...size, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p = await context.newPage();
  p.setDefaultTimeout(5000);
  p.wrong = [];
  p.bodies = [];
  p.on("pageerror", (e) => p.wrong.push(e.message));
  p.on("response", async (r) => {
    if (r.url().startsWith(url)) p.bodies.push(`${r.url()}\n${await r.text().catch(() => "")}`);
  });
  await p.goto(base + path);
  return p;
};
/** painel aberto na aba Estoque */
export const counter = async (email, size) => {
  const p = await open("/gerenciar", size);
  await p.getByLabel("E-mail").fill(email);
  await p.getByLabel("Senha", { exact: true }).fill(pass);
  await p.getByRole("button", { name: "Entrar" }).click();
  await p.getByRole("heading", { name: "Estoque", level: 1 }).waitFor();
  return p;
};
export const box = (p) => p.getByRole("dialog");
export const toast = (p, text) => p.locator(".toast[data-on=true]").filter({ hasText: text }).waitFor();
export const shut = (p) => box(p).getByRole("button", { name: "Fechar" }).click();
export const search = async (p, text) => {
  await p.getByRole("searchbox").fill(text);
  await p.waitForTimeout(150);
};
/** SKU ou código de cada linha à vista, com o disponível */
export const rows = (p) =>
  p.locator(".stock-row").evaluateAll((l) => l.map((r) => `${r.querySelector(".stock-what").innerText.replace(/\n/g, " | ")} = ${r.querySelector(".stock-free b").innerText}`));

/** cadastra capinhas pela tela; lines: [{color, print?, qty, place, price, sku}] */
export const batch = async (p, { fits, style, material = "silicone", finish = "fosco", lines }) => {
  const d = box(p);
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await d.getByRole("button", { name: /Capinhas/ }).click();
  for (const f of fits) {
    await d.locator(".fit-add input").fill(f);
    await d.getByRole("button", { name: "Somar modelo" }).click();
  }
  await d.getByLabel("Como o encaixe foi confirmado?").selectOption("embalagem");
  await d.getByLabel("Tipo", { exact: true }).fill(style);
  await d.getByLabel("Material").fill(material);
  await d.getByLabel("Acabamento").fill(finish);
  await write(d, lines);
  await d.getByRole("button", { name: "Conferir antes de salvar" }).click();
};
export const write = async (d, lines) => {
  for (const [i, l] of lines.entries()) {
    if (i) await d.getByRole("button", { name: "Copiar linha anterior" }).click();
    const f = d.locator(".batch-line").nth(i);
    await f.getByLabel("Cor", { exact: true }).fill(l.color);
    await f.getByLabel("Desenho").selectOption(l.print ? "estampada" : "lisa");
    if (l.print) await f.getByLabel("Nome da estampa").fill(l.print);
    await f.getByLabel("Quantidade").fill(String(l.qty));
    await f.getByLabel("Local").fill(l.place);
    if (l.price) await f.getByLabel("Preço (R$)").fill(l.price);
    if (l.sku) {
      await f.locator("summary").click();
      await f.getByLabel("SKU").fill(l.sku);
    }
  }
};
/** foto de teste desenhada na hora: um quadrado de uma cor */
export const picture = (p, color) =>
  p.evaluate(async (c) => {
    const k = Object.assign(document.createElement("canvas"), { width: 60, height: 60 });
    const x = k.getContext("2d");
    x.fillStyle = c;
    x.fillRect(0, 0, 60, 60);
    return [...new Uint8Array(await (await new Promise((ok) => k.toBlob(ok, "image/png"))).arrayBuffer())];
  }, color);
export const inside = (p) =>
  p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("dialog[open]")].every((d) => d.scrollWidth <= d.clientWidth));
