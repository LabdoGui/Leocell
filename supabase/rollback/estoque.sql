/*
  Volta das migrações 20261224120000_estoque.sql e 20261224120100_fichas.sql.
  psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/rollback/estoque.sql

  - Tudo o que é novo é copiado antes para o schema estoque_backup (aparelhos, IMEI, histórico, encaixes, fichas).
  - O saldo volta para o formato antigo somando por produto e capacidade: nenhuma peça some nem dobra.
  - Fotos enviadas continuam no armazenamento.
  Se estoque_backup já existir de uma volta anterior, o comando para sem mexer em nada: renomeie o schema antes.
*/

create schema estoque_backup;

do $$
declare t text;
begin
  foreach t in array array['products', 'variants', 'staff', 'phone_models', 'model_evidence', 'model_configs', 'variant_details', 'variant_costs', 'variant_fits', 'locations',
    'stock_levels', 'to_classify', 'units', 'unit_codes', 'unit_details', 'unit_costs', 'inspections', 'reservations', 'movements'] loop
    execute format('create table estoque_backup.%I as table public.%I', t, t);
  end loop;
end $$;

-- o que está na loja hoje, somado por produto e capacidade, na linha que já existia antes
create temporary table volta on commit drop as
with na_loja as (
  select v.sku, v.product_id, v.gb,
    coalesce((select sum(l.qty) from public.stock_levels l where l.sku = v.sku), 0)
    + coalesce((select c.qty from public.to_classify c where c.sku = v.sku), 0)
    + (select count(*) from public.units u where u.sku = v.sku and u.status not in ('vendido', 'baixado')) as qty,
    row_number() over (partition by v.product_id, v.gb order by (v.color is null and v.attrs = '{}'::jsonb) desc, v.sku) as ordem
  from public.variants v
)
select sku, ordem, sum(qty) over (partition by product_id, gb) as total from na_loja;

do $$
begin
  if exists (select 1 from volta where total > 9999) then
    raise exception 'uma linha passaria de 9999 peças: nada foi alterado';
  end if;
end $$;

drop trigger demonstracao on public.settings;
drop trigger capacidade on public.variants;
drop table public.movements, public.reservations, public.inspections, public.unit_costs, public.unit_details, public.unit_codes, public.units,
  public.to_classify, public.stock_levels, public.locations, public.variant_fits, public.variant_costs, public.variant_details cascade;

delete from public.variants v using volta where volta.sku = v.sku and volta.ordem > 1;
update public.variants v set stock = volta.total from volta where volta.sku = v.sku;
-- produto arquivado não existia antes: fica fora do site
update public.variants v set active = false from public.products p where p.id = v.product_id and p.archived;

drop function public.stock_move(uuid, jsonb), public.save_variant(jsonb), public.save_batch(uuid, jsonb), public.save_unit(uuid, jsonb), public.unit_move(uuid, jsonb),
  public.find_unit(text), public.remove_product(text), public.load_models(jsonb), public.save_model(jsonb), public.save_location(bigint, text, boolean), public.clear_demo(),
  private.adopt_stock(), private.load_models(jsonb), private.link_models(), private.phone_variant(jsonb, text), private.describe(text, jsonb, text), private.drop_demo(uuid, integer, text, text),
  private.put(text, bigint, integer), private.begin_op(uuid, jsonb), private.end_op(uuid, jsonb), private.valid_imei(text), private.check_capacity(), private.valid_capacity(text, integer), private.check_demo(),
  private.sync_ready(text), private.on_stock(), private.sync_stock(text), private.identity(jsonb, text), private.slug(text), private.plain(text), private.staff_email(), private.no_change();
drop table private.operations;
drop sequence private.case_number;

drop policy "vitrine" on public.products;
drop policy "vitrine" on public.variants;
drop policy "leitura com conta" on public.products;
drop policy "leitura com conta" on public.variants;
drop policy "dono libera custo" on public.staff;
revoke update (costs) on public.staff from authenticated;
revoke update (price, offer_price, offer_until, active) on public.variants from authenticated;

alter table public.staff drop column costs;
drop function private.sees_costs();
alter table public.products drop column model_id, drop column archived;
drop table public.model_configs, public.model_evidence, public.phone_models cascade;
drop index public.uma_por_configuracao, public.uma_sem_detalhe, public.codigo_unico;
alter table public.variants drop column ram, drop column color, drop column attrs, drop column photos, drop column pending, drop column ready, drop column identity;
alter table public.variants add constraint variants_product_id_gb_key unique nulls not distinct (product_id, gb);
comment on column public.variants.stock is null;

grant insert, update, delete on public.products, public.variants to authenticated;
create policy "vitrine" on public.variants for select to anon using (active);
create policy "vitrine" on public.products for select to anon
  using (exists (select 1 from public.variants v where v.product_id = id and v.active));
create policy "leitura com conta" on public.variants for select to authenticated using (active or (select private.is_staff()));
create policy "leitura com conta" on public.products for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.variants v where v.product_id = id and v.active));
create policy "equipe cria" on public.products for insert to authenticated with check ((select private.is_staff()));
create policy "equipe altera" on public.products for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "equipe exclui" on public.products for delete to authenticated using ((select private.is_staff()));
create policy "equipe cria" on public.variants for insert to authenticated with check ((select private.is_staff()));
create policy "equipe exclui" on public.variants for delete to authenticated using ((select private.is_staff()));

do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists "equipe envia fotos" on storage.objects;
    drop policy if exists "equipe vê fotos" on storage.objects;
    drop policy if exists "equipe apaga fotos" on storage.objects;
  end if;
end $$;

-- as duas funções como eram

/* soma ou baixa no valor atual: duas pessoas vendendo ao mesmo tempo não se atropelam */
create function public.move_stock(item text, delta integer) returns integer
language sql set search_path = ''
as $$ update public.variants set stock = least(9999, greatest(0, stock + delta)) where sku = item returning stock $$;
grant execute on function public.move_stock(text, integer) to authenticated;

create or replace function public.save_product(p jsonb, is_new boolean) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  pid text := p ->> 'id';
begin
  if coalesce(jsonb_array_length(p -> 'variants'), 0) = 0 then
    raise exception 'sem_versao';
  end if;
  if is_new then
    insert into public.products
    select r.* from jsonb_populate_record(null::public.products, p - 'variants') r;
  else
    update public.products t set
      brand = r.brand, name = r.name, note = r.note, art = r.art, glyph = r.glyph, sub = r.sub, tier = r.tier,
      inches = r.inches, mp = r.mp, mah = r.mah, net = r.net, used = r.used, folds = r.folds,
      warranty_days = r.warranty_days, position = r.position
    from jsonb_populate_record(null::public.products, p - 'variants') r
    where t.id = pid;
    if not found then
      raise exception 'nao_encontrado';
    end if;
  end if;
  delete from public.variants v
  where v.product_id = pid and v.sku not in (select x ->> 'sku' from jsonb_array_elements(p -> 'variants') x);
  insert into public.variants (sku, product_id, gb, price, stock, active)
  select r.sku, pid, r.gb, r.price, coalesce(r.stock, 0), r.active
  from jsonb_populate_recordset(null::public.variants, p -> 'variants') r
  on conflict (sku) do update set price = excluded.price, active = excluded.active
  where public.variants.product_id = pid;
end $$;
