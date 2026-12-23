-- LeoCell: produtos, ofertas, garantias, visualizações e equipe.
-- Leitura pública só do que está à mostra; qualquer escrita exige ser da equipe.

-- nada nasce exposto: cada permissão abaixo é explícita
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres revoke execute on functions from public;

create schema if not exists private;

-- ---------- tabelas ----------

create table public.products (
  -- vai impresso nos QR Codes: não muda depois de criado
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 80),
  kind text not null check (kind in ('phone', 'accessory')),
  -- marca do aparelho ou categoria do acessório
  brand text not null check (length(brand) between 1 and 40),
  name text not null check (length(name) between 1 and 80),
  note text not null default '' check (length(note) <= 160),
  art text,
  glyph text check (length(glyph) between 1 and 3),
  sub text not null default '' check (length(sub) <= 14),
  tier text check (tier in ('base', 'plus', 'pro', 'max')),
  inches numeric(3, 1) check (inches between 3 and 9),
  mp integer check (mp between 1 and 500),
  mah integer check (mah between 500 and 20000),
  net text check (net in ('4G', '5G')),
  used boolean not null default false,
  folds boolean not null default false,
  -- null = vale o prazo padrão da loja
  warranty_days integer check (warranty_days between 0 and 3650),
  position integer not null default 0,
  check (kind = 'accessory' or (glyph is not null and tier is not null and inches is not null and mp is not null and net is not null))
);

create table public.variants (
  sku text primary key check (length(sku) <= 90),
  product_id text not null references public.products (id) on delete cascade,
  gb integer check (gb between 1 and 8192),
  price numeric(10, 2) not null check (price > 0),
  stock integer not null default 0 check (stock between 0 and 9999),
  offer_price numeric(10, 2),
  -- último dia da oferta; null = até a loja encerrar
  offer_until date,
  -- à mostra no site; o produto some quando nenhuma versão está
  active boolean not null default true,
  unique nulls not distinct (product_id, gb),
  constraint oferta_menor_que_preco check (offer_price is null or (offer_price > 0 and offer_price < price)),
  check (offer_until is null or offer_price is not null)
);

create table public.settings (
  id boolean primary key default true check (id),
  installments integer not null default 1 check (installments between 1 and 48),
  -- juros ao mês em %; 0 = sem juros; null = não informado
  interest numeric(5, 2) check (interest between 0 and 20),
  warranty_new integer check (warranty_new between 0 and 3650),
  warranty_used integer check (warranty_used between 0 and 3650),
  warranty_accessory integer check (warranty_accessory between 0 and 3650),
  -- true enquanto preço e estoque não foram conferidos pela loja
  demo boolean not null default true
);

-- garantias de aparelhos vendidos: dados de clientes, só a equipe lê
create table public.warranties (
  id bigint generated always as identity primary key,
  customer text not null check (length(customer) between 1 and 80),
  phone text not null default '' check (length(phone) <= 30),
  product text not null check (length(product) between 1 and 120),
  imei text not null default '' check (length(imei) <= 40),
  sold_on date not null,
  days integer not null check (days between 1 and 3650),
  ends_on date generated always as (sold_on + days) stored,
  notes text not null default '' check (length(notes) <= 500)
);
create index on public.warranties (ends_on);

create table public.views (
  product_id text not null references public.products (id) on delete cascade,
  day date not null,
  total integer not null default 1,
  primary key (product_id, day)
);

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  -- só o dono convida e remove pessoas
  owner boolean not null default false,
  since timestamptz not null default now()
);

create table private.invites (
  code_hash bytea primary key,
  -- null só no primeiro acesso, o do dono
  email text,
  expires_at timestamptz not null,
  used_at timestamptz
);

-- ---------- quem é da equipe ----------

create function private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = (select auth.uid())) $$;

create function private.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and owner) $$;

grant usage on schema private to authenticated;
grant execute on function private.is_staff(), private.is_owner() to authenticated;

-- ---------- regras de acesso ----------

alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.settings enable row level security;
alter table public.warranties enable row level security;
alter table public.views enable row level security;
alter table public.staff enable row level security;
alter table private.invites enable row level security;

grant select on public.products, public.variants, public.settings to anon, authenticated;
grant insert, update, delete on public.products, public.variants to authenticated;
grant update on public.settings to authenticated;
grant select, insert, update, delete on public.warranties to authenticated;
grant select on public.views, public.staff to authenticated;
grant delete on public.staff to authenticated;

create policy "vitrine" on public.variants for select to anon using (active);
create policy "vitrine" on public.products for select to anon
  using (exists (select 1 from public.variants v where v.product_id = id and v.active));
create policy "vitrine" on public.settings for select to anon using (true);

create policy "leitura com conta" on public.variants for select to authenticated using (active or (select private.is_staff()));
create policy "leitura com conta" on public.products for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.variants v where v.product_id = id and v.active));
create policy "leitura com conta" on public.settings for select to authenticated using (true);

create policy "equipe cria" on public.products for insert to authenticated with check ((select private.is_staff()));
create policy "equipe altera" on public.products for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "equipe exclui" on public.products for delete to authenticated using ((select private.is_staff()));
create policy "equipe cria" on public.variants for insert to authenticated with check ((select private.is_staff()));
create policy "equipe altera" on public.variants for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "equipe exclui" on public.variants for delete to authenticated using ((select private.is_staff()));
create policy "equipe altera" on public.settings for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "só a equipe" on public.warranties for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "só a equipe" on public.views for select to authenticated using ((select private.is_staff()));
create policy "só a equipe" on public.staff for select to authenticated using ((select private.is_staff()));
-- o dono não remove a si mesmo: a loja nunca fica sem acesso
create policy "dono remove" on public.staff for delete to authenticated
  using ((select private.is_owner()) and not owner);

-- ---------- funções chamadas pelo site ----------

create function private.today() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

/* soma uma visualização; não guarda nada sobre quem viu */
create function public.register_view(product text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.views (product_id, day)
  select p.id, private.today() from public.products p
  where p.id = product and exists (select 1 from public.variants v where v.product_id = p.id and v.active)
  on conflict (product_id, day) do update set total = public.views.total + 1
$$;
grant execute on function public.register_view(text) to anon, authenticated;

create function public.product_views(days integer) returns table (product_id text, total bigint)
language sql stable set search_path = ''
as $$
  select v.product_id, sum(v.total) from public.views v
  where v.day > (now() at time zone 'America/Sao_Paulo')::date - days
  group by 1 order by 2 desc, 1
$$;
grant execute on function public.product_views(integer) to authenticated;

/* soma ou baixa no valor atual: duas pessoas vendendo ao mesmo tempo não se atropelam */
create function public.move_stock(item text, delta integer) returns integer
language sql set search_path = ''
as $$ update public.variants set stock = least(9999, greatest(0, stock + delta)) where sku = item returning stock $$;
grant execute on function public.move_stock(text, integer) to authenticated;

/*
  Grava a ficha do produto e as versões de uma vez; as regras de acesso continuam valendo.
  Estoque e oferta de versões que já existem não mudam aqui: têm tela própria, e a ficha
  pode estar aberta há tempo.
*/
create function public.save_product(p jsonb, is_new boolean) returns void
language plpgsql set search_path = ''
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
grant execute on function public.save_product(jsonb, boolean) to authenticated;

-- ---------- convites ----------

create function private.hash(code text) returns bytea
language sql immutable set search_path = ''
as $$ select sha256(convert_to(lower(regexp_replace(code, '[^0-9a-zA-Z]', '', 'g')), 'UTF8')) $$;

/* código de uso único, 7 dias, preso ao e-mail; serve para entrar na equipe ou trocar a senha */
create function public.create_invite(for_email text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  raw text := encode(extensions.gen_random_bytes(8), 'hex');
begin
  if not private.is_owner() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  if for_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'email_invalido';
  end if;
  delete from private.invites where email = lower(trim(for_email)) or expires_at < now() - interval '30 days';
  insert into private.invites values (private.hash(raw), lower(trim(for_email)), now() + interval '7 days');
  return regexp_replace(raw, '(.{4})(?=.)', '\1-', 'g');
end $$;
grant execute on function public.create_invite(text) to authenticated;

/* as duas abaixo só a função "acesso" chama, com a chave secreta do servidor */
create function public.check_invite(code text, for_email text) returns table (ok boolean, account uuid)
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.invites i
    where i.code_hash = private.hash(code) and i.used_at is null and i.expires_at > now()
      and (i.email is null or i.email = lower(trim(for_email)))
  ), (select u.id from auth.users u where u.email = lower(trim(for_email)) limit 1)
$$;

create function public.accept_invite(code text, for_email text, account uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  first boolean;
begin
  update private.invites i set used_at = now()
  where i.code_hash = private.hash(code) and i.used_at is null and i.expires_at > now()
    and (i.email is null or i.email = lower(trim(for_email)))
  returning i.email is null into first;
  if not found then
    return false;
  end if;
  insert into public.staff (user_id, email, owner) values (account, lower(trim(for_email)), first)
  on conflict (user_id) do update set owner = public.staff.owner or excluded.owner;
  return true;
end $$;
grant execute on function public.check_invite(text, text), public.accept_invite(text, text, uuid) to service_role;

insert into public.settings (installments, interest) values (21, 0);
