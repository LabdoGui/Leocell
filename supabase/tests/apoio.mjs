/** Ligação com o Supabase local e pessoas de teste. Nunca aponta para o banco da loja. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

export const url = "http://127.0.0.1:54321";
const status = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
export const { PUBLISHABLE_KEY: key, SECRET_KEY: secret, DB_URL } = status;
if (!/@(127\.0\.0\.1|localhost):/.test(DB_URL)) throw new Error("Estes testes só rodam no banco local.");

export const client = (k = key) => createClient(url, k, { auth: { persistSession: false, autoRefreshToken: false } });
export const sql = (q) => execFileSync("psql", [DB_URL, "-qtAc", q], { encoding: "utf8" }).trim();
export const file = (path) =>
  execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-1", "-q", "-o", "/dev/null", "-f", path], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

export const lote = "supabase/migrations/20261224180000_custo_beneficio.sql";

export const pass = "senha-longa-de-teste";
export const enter = async (email, password = pass) => {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password });
  return { c, error };
};
/** cria a conta já na equipe */
export const member = async (email, { owner = false, costs = false } = {}) => {
  const { data, error } = await client(secret).auth.admin.createUser({ email, password: pass, email_confirm: true });
  if (error) throw error;
  sql(`insert into staff (user_id, email, owner, costs) values ('${data.user.id}', '${email}', ${owner}, ${costs})`);
  return (await enter(email)).c;
};
/** IMEI de mentira com o último dígito certo, só para teste */
export const imei = (seed) => {
  const body = String(seed).padStart(14, "0").slice(0, 14);
  const sum = [...body].reduce((t, d, i) => t + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : +d), 0);
  return body + ((10 - (sum % 10)) % 10);
};
export const op = () => crypto.randomUUID();
/** chama uma função do banco e devolve o dado; em erro, o texto dele */
export const call = async (c, name, args) => {
  const { data, error } = await c.rpc(name, args);
  return error ? { error: error.message, code: error.code } : (data ?? {});
};
/** volta o banco local ao começo: carga inicial, sem contas nem movimentos; without = aparelhos que ainda não tinham entrado */
export const fresh = (without = []) => {
  sql(`truncate public.products, public.variants, public.phone_models, public.units, public.movements, public.reservations, public.inspections, public.stock_levels,
    public.to_classify, public.warranties, public.views, private.operations, private.invites restart identity cascade`);
  sql("alter sequence private.case_number restart; delete from public.locations where id > 2; update public.settings set demo = true; delete from auth.users");
  file("supabase/migrations/20261224120100_fichas.sql");
  if (!without.length) {
    file(lote);
    return file("supabase/seed.sql");
  }
  const old = join(mkdtempSync(join(tmpdir(), "leocell-")), "seed.sql");
  const rows = readFileSync("supabase/seed.sql", "utf8").split("\n");
  writeFileSync(old, rows.filter((l) => !without.some((id) => l.startsWith(`  ('${id}',`))).join("\n"));
  file(old);
};
