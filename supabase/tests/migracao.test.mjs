/**
 * Ida e volta da migração do estoque, sobre a carga antiga.
 * Tudo acontece numa transação desfeita no final: o banco local fica como estava.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DB_URL } from "./apoio.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const seed = read("seed.sql");
const products = seed.slice(0, seed.indexOf("-- liga os celulares"));
const models = read("migrations/20261224120100_fichas.sql");

/** o desenho inteiro do banco da loja em texto: colunas, travas, índices, regras, permissões, funções e gatilhos */
const shape = `select md5(string_agg(x, E'\\n' order by x)) from (
  select format('col %s.%s %s %s %s', table_name, column_name, data_type, is_nullable, column_default) x from information_schema.columns where table_schema in ('public', 'private')
  union all select format('con %s %s %s', conrelid::regclass, conname, pg_get_constraintdef(oid)) from pg_constraint where connamespace in ('public'::regnamespace, 'private'::regnamespace) and contype <> 'n'
  union all select format('idx %s', indexdef) from pg_indexes where schemaname in ('public', 'private')
  union all select format('pol %s %s %s %s %s %s', tablename, policyname, cmd, roles, qual, with_check) from pg_policies where schemaname in ('public', 'private')
  union all select format('tab %s %s %s', oid::regclass, relrowsecurity, (select string_agg(a::text, ',' order by a::text) from unnest(relacl) a)) from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind in ('r', 'S')
  union all select format('fun %s %s %s %s', p.oid::regprocedure, prosecdef, prosrc, (select string_agg(a::text, ',' order by a::text) from unnest(proacl) a)) from pg_proc p where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all select format('trg %s %s', tgrelid::regclass, tgname) from pg_trigger t join pg_class c on c.oid = tgrelid where not tgisinternal and relnamespace in ('public'::regnamespace, 'private'::regnamespace)
) q;`;
const say = (name, q) => `select '${name}=' || (${q})::text;`;
const old = `(select sum(stock) from variants)`;
const total = `(select coalesce(sum(qty), 0) from stock_levels) + (select coalesce(sum(qty), 0) from to_classify) + (select count(*) from units where status not in ('vendido', 'baixado'))`;
const cards = `(select md5(string_agg(concat_ws('|', sku, product_id, gb, price, offer_price, offer_until, active), ',' order by sku)) from variants)`;

const script = `
begin;
set local client_min_messages = error;
drop schema public cascade; create schema public; grant usage on schema public to anon, authenticated, service_role;
drop schema private cascade;
do $$ declare p text; begin
  for p in select policyname from pg_policies where schemaname = 'storage' and policyname like 'equipe %' loop execute format('drop policy %I on storage.objects', p); end loop;
end $$;
${read("migrations/20261223163034_loja.sql")}
select 'antes=' || (${shape.replace(/;$/, "")});
${products}
delete from auth.users;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000001', 'dono@exemplo.test');
insert into staff (user_id, email, owner) values ('00000000-0000-4000-8000-000000000001', 'dono@exemplo.test', true);
insert into warranties (customer, product, sold_on, days) values ('Cliente', 'Antigo', '2026-12-01', 90);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
${say("pecas", old)} ${say("ficha", cards)}
${read("migrations/20261224120000_estoque.sql")}
${models}
${say("depois", total)} ${say("ficha2", cards)}
${say("repetir", "private.adopt_stock()")} ${say("total2", total)}
${say("quarenta", "select qty || ',' || demo from to_classify where sku = 'capinha-de-silicone'")}
${say("vitrine40", "select stock || ',' || pending from variants where sku = 'capinha-de-silicone'")}
${say("outros", "select string_agg(l.sku || ':' || p.name, ',') from stock_levels l join locations p on p.id = l.location_id where sku = 'cabo-usb-c'")}
${say("imeis", "select count(*) from units")}
insert into locations (name) values ('A1');
create temporary table lote on commit drop as select jsonb_build_object('from_pending', 'capinha-de-silicone', 'product', jsonb_build_object('id', 'capa-classica-de-silicone', 'name', 'Capa clássica de silicone', 'brand', 'Capinhas', 'art', 'case'),
  'lines', jsonb_build_array(jsonb_build_object('sku', 'CAP-001', 'attrs', '{"style":"Clássica","material":"Silicone","design":"lisa"}'::jsonb, 'color', 'Preta', 'fits', '[{"model":"iphone-15","proof":"embalagem"}]'::jsonb,
    'price', 49.9, 'qty', 12, 'location', (select id from locations where name = 'A1')))) p;
${say("doze", "select save_batch('00000000-0000-4000-8000-0000000000aa', p) from lote")}
${say("denovo", "select save_batch('00000000-0000-4000-8000-0000000000aa', p) from lote")}
${say("restam", "select qty from to_classify where sku = 'capinha-de-silicone'")}
${say("preta", "select stock from variants where sku = 'CAP-001'")}
${say("total3", total)}
insert into locations (name) values ('Vitrine');
${say(
  "aparelho",
  `select save_unit('00000000-0000-4000-8000-0000000000ab', jsonb_build_object('product', 'iphone-15', 'gb', 128, 'color', (select colors[1] from phone_models where id = 'iphone-15'), 'confirmed', true,
  'condition', 'seminovo', 'location', (select id from locations where name = 'Vitrine'), 'serie', 'TESTE0001', 'from_pending', 'iphone-15-128'))`,
)}
${say("total4", total)}
select 'vendido=' || stock_move('00000000-0000-4000-8000-0000000000ac', jsonb_build_object('action', 'venda', 'sku', 'CAP-001', 'qty', 2))::text;
${say("total5", total)}
${read("rollback/estoque.sql")}
select 'volta=' || (${shape.replace(/;$/, "")});
${say("total6", old)} ${say("silicone", "select sum(stock) from variants where product_id in ('capinha-de-silicone', 'capa-classica-de-silicone')")}
${say("ficha3", cards.replace("from variants", "from variants where sku <> ''CAP-001''").replaceAll("''", "'"))}
${say("guardado", "select (select count(*) from estoque_backup.movements) || ',' || (select value from estoque_backup.unit_codes)")}
${say("garantia", "select count(*) from warranties")}
rollback;
`;
const out = execFileSync("psql", [DB_URL, "-qtA", "-v", "ON_ERROR_STOP=1"], { input: script, encoding: "utf8", maxBuffer: 1 << 24, stdio: ["pipe", "pipe", "pipe"] });
const r = Object.fromEntries(
  out
    .split("\n")
    .filter((l) => /^\w+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);

test("a migração leva todas as peças, sem criar nem perder, e mantém códigos, preços e ofertas", () => {
  assert.equal(r.depois, r.pecas);
  assert.equal(r.ficha2, r.ficha);
  assert.equal(r.imeis, "0", "nenhum aparelho inventado");
  assert.equal(r.outros, "cabo-usb-c:Demonstração");
});

test("as 40 capinhas ficam a classificar e não aparecem como variação confirmada", () => {
  assert.equal(r.quarenta, "40,true");
  assert.equal(r.vitrine40, "0,true");
});

test("repetir a rotina não muda nada", () => {
  assert.equal(r.repetir, "0");
  assert.equal(r.total2, r.pecas);
});

test("classificar 12 deixa 28; repetir o mesmo envio não tira mais 12", () => {
  assert.deepEqual(JSON.parse(r.doze), { skus: ["CAP-001"], pending: 28 });
  assert.equal(JSON.parse(r.denovo).repeated, true);
  assert.equal(r.restam, "28");
  assert.equal(r.preta, "12");
  assert.equal(r.total3, r.pecas, "total da loja igual");
});

test("celular identificado sai do saldo a classificar", () => {
  assert.equal(JSON.parse(r.aparelho).status, "disponivel");
  assert.equal(r.total4, r.pecas);
  assert.equal(+r.total5, r.pecas - 2);
});

test("a volta devolve o desenho antigo, com o saldo do momento e cópia do que era novo", () => {
  assert.equal(r.volta, r.antes);
  assert.equal(+r.total6, r.pecas - 2);
  assert.equal(r.silicone, "38");
  assert.equal(r.ficha3, r.ficha);
  assert.match(r.guardado, /^\d+,TESTE0001$/);
  assert.equal(r.garantia, "1");
});
