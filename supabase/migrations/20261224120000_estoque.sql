-- LeoCell: estoque por variação e por aparelho, fichas de fábrica, locais, reservas e histórico.
-- Nada é apagado: o saldo antigo vira "a classificar" (capinhas e celulares) ou vai para um local.
-- Volta: supabase/rollback/estoque.sql

-- ---------- fichas de fábrica ----------

create table public.phone_models (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 80),
  brand text not null check (length(brand) between 1 and 40),
  name text not null check (length(name) between 1 and 80),
  -- região da ficha: a versão de fora pode ter outro encaixe, chip ou memória
  region text not null default 'BR' check (length(region) between 2 and 20),
  note text not null default '' check (length(note) <= 300),
  -- códigos do fabricante: SM-A176B/DS, XT2433-1
  codes text[] not null default '{}',
  -- capacidades de fábrica em GB; vazio = ainda não confirmadas
  capacities integer[] not null default '{}',
  colors text[] not null default '{}',
  -- só o que tem fonte; campo ausente = pendente, nunca zero nem "não possui"
  specs jsonb not null default '{}' check (jsonb_typeof(specs) = 'object'),
  unique (name, region)
);

-- de onde veio cada dado e o que falta: só a equipe lê
create table public.model_evidence (
  model_id text primary key references public.phone_models (id) on delete cascade,
  sources jsonb not null default '[]',
  pending jsonb not null default '{}',
  -- campos revistos pela loja: {campo: {source, by, on}}
  fields jsonb not null default '{}'
);

-- combinações que existem de verdade; ausência = precisa conferir na caixa
create table public.model_configs (
  id bigint generated always as identity primary key,
  model_id text not null references public.phone_models (id) on delete cascade,
  gb integer not null check (gb between 1 and 8192),
  -- null = o fabricante não publica
  ram integer check (ram between 1 and 64),
  -- null = memória confirmada, cor ainda não
  color text check (length(color) between 1 and 40),
  code text,
  ean text,
  source text not null default 'fabricante' check (source in ('fabricante', 'loja')),
  by_email text,
  at timestamptz not null default now(),
  unique nulls not distinct (model_id, gb, ram, color)
);

-- ---------- produto e variação ----------

alter table public.products
  add column model_id text references public.phone_models (id),
  add column archived boolean not null default false;

alter table public.variants
  add column ram integer check (ram between 1 and 64),
  add column color text check (length(color) between 1 and 40),
  -- capinha: tipo, material, desenho...; película e cabo: os campos da categoria
  add column attrs jsonb not null default '{}' check (jsonb_typeof(attrs) = 'object'),
  add column photos text[] not null default '{}' check (cardinality(photos) <= 8),
  -- há peças desta linha ainda sem identificar
  add column pending boolean not null default false,
  -- false = falta confirmar encaixe ou desenho: não vai ao site
  add column ready boolean not null default true,
  -- resumo do que a peça é, para achar repetidas
  add column identity text;

alter table public.variants drop constraint variants_product_id_gb_key;
create unique index uma_por_configuracao on public.variants (product_id, gb, ram, lower(color)) nulls not distinct where gb is not null;
create unique index uma_sem_detalhe on public.variants (product_id) where gb is null and attrs = '{}'::jsonb;
create unique index codigo_unico on public.variants (lower(sku));
create index on public.variants (identity);

comment on column public.variants.stock is 'Disponível. Calculado pelos gatilhos a partir de stock_levels, reservations e units: ninguém escreve aqui.';

-- dados de operação da variação: só a equipe
create table public.variant_details (
  sku text primary key references public.variants (sku) on delete cascade on update cascade,
  barcode text check (barcode ~ '^[0-9A-Za-z-]{4,32}$'),
  supplier text check (length(supplier) <= 80),
  supplier_ref text check (length(supplier_ref) <= 60),
  package_code text check (length(package_code) <= 60),
  min_stock integer check (min_stock between 0 and 9999),
  notes text not null default '' check (length(notes) <= 500)
);

create table public.variant_costs (
  sku text primary key references public.variants (sku) on delete cascade on update cascade,
  cost numeric(10, 2) not null check (cost >= 0)
);

-- encaixe confirmado. Duas linhas = a mesma peça serve nos dois, com um saldo só
create table public.variant_fits (
  sku text not null references public.variants (sku) on delete cascade on update cascade,
  model_id text not null references public.phone_models (id),
  proof text not null check (proof in ('embalagem', 'fabricante', 'conferencia')),
  detail text not null default '' check (length(detail) <= 160),
  by_email text,
  at timestamptz not null default now(),
  primary key (sku, model_id)
);
create index on public.variant_fits (model_id);

-- ---------- saldo ----------

create table public.locations (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 40),
  -- demo guarda só o saldo fictício que veio da montagem do site
  demo boolean not null default false,
  archived boolean not null default false
);
create unique index on public.locations (lower(name));
insert into public.locations (name, demo) values ('Sem local definido', false), ('Demonstração', true);

create table public.stock_levels (
  sku text not null references public.variants (sku) on update cascade,
  location_id bigint not null references public.locations (id),
  qty integer not null check (qty between 0 and 9999),
  primary key (sku, location_id)
);

-- peças que existem, mas ainda sem cor, modelo ou aparelho identificado
create table public.to_classify (
  sku text primary key references public.variants (sku) on update cascade,
  qty integer not null check (qty between 0 and 9999),
  demo boolean not null default false
);

create table public.units (
  id bigint generated always as identity primary key,
  code text not null unique,
  sku text not null references public.variants (sku) on update cascade,
  condition text not null check (condition in ('novo-lacrado', 'novo-aberto', 'vitrine', 'seminovo', 'recondicionado')),
  status text not null check (status in ('disponivel', 'reservado', 'conferencia', 'manutencao', 'vendido', 'baixado')),
  location_id bigint not null references public.locations (id),
  -- null = vale o preço da variação
  price numeric(10, 2) check (price > 0),
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  included text not null default '' check (length(included) <= 200),
  warranty_days integer check (warranty_days between 0 and 3650),
  battery integer check (battery between 1 and 100),
  battery_state text not null default 'nao-informado' check (battery_state in ('nao-informado', 'nao-testado', 'medido', 'nao-se-aplica')),
  battery_on date,
  cycles integer check (cycles between 0 and 9999),
  -- {tela, laterais, tampa, lentes}: texto do que se vê; ausente = não informado
  marks jsonb not null default '{}' check (jsonb_typeof(marks) = 'object'),
  -- {toque: aprovado, ...}; ausente = não informado
  checks jsonb not null default '{}' check (jsonb_typeof(checks) = 'object'),
  parts text not null default '' check (length(parts) <= 300),
  repairs text not null default '' check (length(repairs) <= 300),
  note text not null default '' check (length(note) <= 300),
  entered_at timestamptz not null default now(),
  check ((battery is null) = (battery_state <> 'medido')),
  check (battery is null or battery_on is not null)
);
create index on public.units (sku);

-- IMEI e série: única lista, então o mesmo número não entra duas vezes nem trocando de campo
create table public.unit_codes (
  space text not null generated always as (case when kind = 'serie' then 'serie' else 'imei' end) stored,
  value text not null,
  kind text not null check (kind in ('imei1', 'imei2', 'serie')),
  unit_id bigint not null references public.units (id) on delete cascade,
  primary key (space, value),
  unique (unit_id, kind),
  check (kind = 'serie' and value ~ '^[0-9A-Z]{4,24}$' or kind <> 'serie' and value ~ '^[0-9]{15}$')
);

create table public.unit_details (
  unit_id bigint primary key references public.units (id) on delete cascade,
  supplier text check (length(supplier) <= 80),
  -- o que o cliente contou na avaliação: não é teste da equipe
  customer_says text not null default '' check (length(customer_says) <= 500),
  notes text not null default '' check (length(notes) <= 500)
);

create table public.unit_costs (
  unit_id bigint primary key references public.units (id) on delete cascade,
  cost numeric(10, 2) not null check (cost >= 0)
);

create table public.inspections (
  id bigint generated always as identity primary key,
  unit_id bigint not null references public.units (id),
  at timestamptz not null default now(),
  by_email text not null,
  battery integer,
  cycles integer,
  marks jsonb not null default '{}',
  checks jsonb not null default '{}',
  notes text not null default '' check (length(notes) <= 500)
);
create index on public.inspections (unit_id);

create table public.reservations (
  id bigint generated always as identity primary key,
  sku text not null references public.variants (sku) on update cascade,
  unit_id bigint references public.units (id),
  qty integer not null check (qty between 1 and 9999),
  customer text not null default '' check (length(customer) <= 80),
  until date,
  status text not null default 'ativa' check (status in ('ativa', 'vendida', 'cancelada')),
  by_email text not null,
  at timestamptz not null default now(),
  closed_at timestamptz,
  check (unit_id is null or qty = 1)
);
create unique index um_por_aparelho on public.reservations (unit_id) where status = 'ativa';
create index on public.reservations (sku) where status = 'ativa';

-- histórico: só cresce
create table public.movements (
  id bigint generated always as identity primary key,
  op uuid not null,
  line integer not null default 1,
  at timestamptz not null default now(),
  by_id uuid,
  by_email text not null,
  kind text not null check (kind in ('entrada', 'classificacao', 'venda', 'baixa', 'devolucao', 'reserva', 'cancelamento', 'transferencia', 'ajuste', 'situacao', 'correcao', 'demonstracao', 'migracao')),
  sku text not null references public.variants (sku) on update cascade,
  unit_id bigint references public.units (id),
  qty integer not null,
  -- quanto mudou nas peças identificadas e nas que estão a classificar
  delta integer not null default 0,
  pending_delta integer not null default 0,
  from_location bigint references public.locations (id),
  to_location bigint references public.locations (id),
  reservation_id bigint references public.reservations (id),
  -- devolução aponta para a venda
  sale_id bigint references public.movements (id),
  reason text not null default '' check (length(reason) <= 300),
  unique (op, line)
);
create index on public.movements (sku, id desc);
create index on public.movements (unit_id) where unit_id is not null;
create index on public.movements (sale_id) where sale_id is not null;

create function private.no_change() returns trigger language plpgsql set search_path = ''
as $$ begin raise exception 'historico_nao_muda'; end $$;
create trigger so_cresce before update of op, line, at, by_id, by_email, kind, unit_id, qty, delta, pending_delta, reason or delete on public.movements
  for each row execute function private.no_change();
create trigger so_cresce before update or delete on public.inspections for each row execute function private.no_change();

-- cada envio traz um número único: repetir devolve o mesmo resultado, sem mexer de novo
create table private.operations (
  op uuid primary key,
  body_hash text not null,
  result jsonb,
  at timestamptz not null default now()
);
create sequence private.case_number;

alter table public.staff add column costs boolean not null default false;

-- ---------- peças de apoio ----------

create function private.sees_costs() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and (owner or costs)) $$;
grant execute on function private.sees_costs() to authenticated;

create function private.staff_email() returns text
language plpgsql stable security definer set search_path = ''
as $$
declare who text;
begin
  select email into who from public.staff where user_id = (select auth.uid());
  if who is null then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  return who;
end $$;

/* sem acento, caixa nem espaço sobrando: "Lisa " e "lisa" são a mesma coisa */
create function private.plain(t text) returns text
language sql immutable set search_path = ''
as $$ select trim(regexp_replace(translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z0-9]+', ' ', 'g')) $$;

create function private.slug(t text) returns text
language sql immutable set search_path = ''
as $$ select replace(private.plain(t), ' ', '-') $$;

/* o que faz duas peças serem a mesma mercadoria; fornecedor, preço e encaixe ficam de fora */
create function private.identity(a jsonb, color text) returns text
language sql immutable set search_path = ''
as $$
  select md5(concat_ws('|',
    private.plain(a ->> 'maker'), private.plain(a ->> 'line'), private.plain(a ->> 'style'), private.plain(a ->> 'material'),
    private.plain(color), private.plain(a ->> 'color2'), private.plain(a ->> 'clarity'), private.plain(a ->> 'finish'),
    private.plain(a ->> 'design'), private.plain(a ->> 'print'), private.plain(a ->> 'printCode'),
    (select string_agg(x, ',' order by x) from (select private.plain(f) x from jsonb_array_elements_text(coalesce(a -> 'features', '[]')) f) q),
    (select string_agg(k || '=' || private.plain(v), ',' order by k) from jsonb_each_text(a) e(k, v)
      where k not in ('maker', 'line', 'style', 'material', 'color2', 'clarity', 'finish', 'design', 'print', 'printCode', 'features', 'theme'))))
$$;

/* disponível = o que está nos locais menos as reservas; celular = aparelhos disponíveis */
create function private.sync_stock(item text) returns void
language sql security definer set search_path = ''
as $$
  update public.variants v set
    stock = case when (select kind from public.products where id = v.product_id) = 'phone'
      then (select count(*) from public.units u where u.sku = v.sku and u.status = 'disponivel')
      else greatest(0, coalesce((select sum(l.qty) from public.stock_levels l where l.sku = v.sku), 0)
        - coalesce((select sum(r.qty) from public.reservations r where r.sku = v.sku and r.unit_id is null and r.status = 'ativa'), 0)) end,
    pending = exists (select 1 from public.to_classify c where c.sku = v.sku and c.qty > 0)
  where v.sku = item
$$;

create function private.on_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op <> 'DELETE' then
    perform private.sync_stock(new.sku);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and new.sku <> old.sku) then
    perform private.sync_stock(old.sku);
  end if;
  return null;
end $$;
create trigger saldo after insert or update or delete on public.stock_levels for each row execute function private.on_stock();
create trigger saldo after insert or update or delete on public.to_classify for each row execute function private.on_stock();
create trigger saldo after insert or update of sku, status or delete on public.units for each row execute function private.on_stock();
create trigger saldo after insert or update or delete on public.reservations for each row execute function private.on_stock();

/* capinha só fica pronta para o site com encaixe confirmado e desenho conferido */
create function private.sync_ready(item text) returns void
language sql security definer set search_path = ''
as $$
  update public.variants v set ready = v.attrs ->> 'design' is null
    or (v.attrs ->> 'design' <> 'conferir' and exists (select 1 from public.variant_fits f where f.sku = v.sku))
  where v.sku = item
$$;

/*
  Capacidade que não está na ficha não entra. Exceção: a que a loja já vendia antes da ficha,
  porque a fonte pode listar só o que está à venda hoje; o relatório de fichas aponta essas.
*/
create function private.valid_capacity(pid text, g integer) returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (
    select 1 from public.products p join public.phone_models m on m.id = p.model_id
    where p.id = pid and cardinality(m.capacities) > 0 and not g = any (m.capacities)
  ) or exists (select 1 from public.variants v where v.product_id = pid and v.gb = g)
$$;

create function private.check_capacity() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.gb is not null and not private.valid_capacity(new.product_id, new.gb) then
    raise exception 'capacidade_invalida';
  end if;
  return new;
end $$;
create trigger capacidade before insert or update of gb, product_id on public.variants for each row execute function private.check_capacity();

/* 15 dígitos com o verificador certo */
create function private.valid_imei(n text) returns boolean
language sql immutable set search_path = ''
as $$
  select n ~ '^[0-9]{15}$' and (
    select sum(case when i % 2 = 0 then d * 2 - case when d > 4 then 9 else 0 end else d end)
    from (select i, substr(n, i, 1)::integer d from generate_series(1, 15) i) q
  ) % 10 = 0
$$;

/* abre o envio; devolve o resultado guardado se ele já foi feito */
create function private.begin_op(op uuid, body jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare done private.operations;
begin
  if op is null then
    raise exception 'sem_operacao';
  end if;
  insert into private.operations (op, body_hash) values (begin_op.op, md5(body::text)) on conflict do nothing;
  if found then
    return null;
  end if;
  select * into done from private.operations o where o.op = begin_op.op;
  if done.body_hash <> md5(body::text) then
    raise exception 'operacao_diferente';
  end if;
  return coalesce(done.result, '{}') || '{"repeated": true}';
end $$;

create function private.end_op(op uuid, result jsonb) returns jsonb
language sql security definer set search_path = ''
as $$ update private.operations o set result = end_op.result where o.op = end_op.op returning o.result $$;

/* soma ou tira num local; a trava é da linha da variação, feita por quem chama */
create function private.put(item text, place bigint, delta integer) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.locations where id = place and not archived) then
    raise exception 'local_invalido';
  end if;
  if delta < 0 and coalesce((select qty from public.stock_levels where sku = item and location_id = place), 0) + delta < 0 then
    raise exception 'saldo_insuficiente';
  end if;
  update public.stock_levels set qty = qty + delta where sku = item and location_id = place;
  if not found then
    insert into public.stock_levels (sku, location_id, qty) values (item, place, delta);
  end if;
  delete from public.stock_levels where sku = item and location_id = place and qty = 0;
end $$;

/* a primeira peça real tira de cena o saldo fictício daquela variação; devolve a próxima linha do histórico */
create function private.drop_demo(op uuid, line integer, item text, who text) returns integer
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in select l.qty, l.location_id from public.stock_levels l join public.locations p on p.id = l.location_id where l.sku = item and p.demo loop
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, delta, from_location, reason)
    values (op, line, (select auth.uid()), who, 'demonstracao', item, r.qty, -r.qty, r.location_id, 'Saldo de demonstração retirado');
    delete from public.stock_levels where sku = item and location_id = r.location_id;
    line := line + 1;
  end loop;
  return line;
end $$;

-- ---------- acessórios: um movimento por vez ----------

/*
  p: {action, sku, qty, location, to, count, reason, reservation, customer, until, sale}
  action: entrada | venda | baixa | reserva | cancelar | transferir | ajuste | devolucao | ajuste-pendente
*/
create function public.stock_move(op uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
  done jsonb := private.begin_op(op, p);
  act text := p ->> 'action';
  item text := p ->> 'sku';
  n integer := coalesce((p ->> 'qty')::integer, 0);
  place bigint := (p ->> 'location')::bigint;
  dest bigint := (p ->> 'to')::bigint;
  why text := trim(coalesce(p ->> 'reason', ''));
  v public.variants;
  res public.reservations;
  sale public.movements;
  ln integer := 1;
  old integer;
  mov bigint;
  is_phone boolean;
begin
  if done is not null then
    return done;
  end if;
  if act in ('cancelar', 'venda') and p ->> 'reservation' is not null then
    select sku into item from public.reservations where id = (p ->> 'reservation')::bigint;
  end if;
  -- a trava: duas vendas da última peça passam uma de cada vez por aqui
  select * into v from public.variants where sku = item for update;
  if not found then
    raise exception 'nao_encontrado';
  end if;
  select kind = 'phone' into is_phone from public.products where id = v.product_id;

  if act = 'ajuste-pendente' then
    n := (p ->> 'count')::integer;
    select qty into old from public.to_classify where sku = item;
    if old is null or n is null or n < 0 then
      raise exception 'quantidade_invalida';
    elsif length(why) < 3 then
      raise exception 'sem_motivo';
    end if;
    update public.to_classify set qty = n, demo = false where sku = item;
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, pending_delta, reason)
    values (op, 1, auth.uid(), who, 'ajuste', item, n, n - old, why);
    return private.end_op(op, jsonb_build_object('sku', item, 'pending', n));
  end if;

  if is_phone then
    raise exception 'escolha_o_aparelho';
  end if;
  if act not in ('ajuste', 'cancelar') and not (act = 'venda' and p ->> 'reservation' is not null) and n not between 1 and 9999 then
    raise exception 'quantidade_invalida';
  end if;
  if act in ('venda', 'baixa', 'reserva', 'transferir') and exists (
    select 1 from public.stock_levels l join public.locations o on o.id = l.location_id where l.sku = item and o.demo
  ) then
    raise exception 'saldo_demonstracao';
  end if;

  if act = 'entrada' then
    ln := private.drop_demo(op, ln, item, who);
    perform private.put(item, place, n);
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, delta, to_location, reason)
    values (op, ln, auth.uid(), who, 'entrada', item, n, n, place, why) returning id into mov;

  elsif act in ('venda', 'baixa') then
    if p ->> 'reservation' is not null then
      select * into res from public.reservations where id = (p ->> 'reservation')::bigint for update;
      if res.status <> 'ativa' then
        raise exception 'reserva_encerrada';
      end if;
      n := res.qty;
    elsif v.stock < n then
      raise exception 'saldo_insuficiente';
    end if;
    if act = 'baixa' and length(why) < 3 then
      raise exception 'sem_motivo';
    end if;
    if place is null then
      select min(location_id) into place from public.stock_levels where sku = item having count(*) = 1;
      if place is null then
        raise exception 'escolha_o_local';
      end if;
    end if;
    -- a reserva sai antes, para o disponível não ficar negativo no meio do caminho
    if res.id is not null then
      update public.reservations set status = 'vendida', closed_at = now() where id = res.id;
    end if;
    perform private.put(item, place, -n);
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, delta, from_location, reservation_id, reason)
    values (op, 1, auth.uid(), who, act, item, n, -n, place, res.id, why) returning id into mov;

  elsif act = 'reserva' then
    if v.stock < n then
      raise exception 'saldo_insuficiente';
    end if;
    insert into public.reservations (sku, qty, customer, until, by_email)
    values (item, n, trim(coalesce(p ->> 'customer', '')), (p ->> 'until')::date, who) returning * into res;
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, reservation_id, reason)
    values (op, 1, auth.uid(), who, 'reserva', item, n, res.id, why) returning id into mov;

  elsif act = 'cancelar' then
    select * into res from public.reservations where id = (p ->> 'reservation')::bigint for update;
    if res.id is null or res.status <> 'ativa' then
      raise exception 'reserva_encerrada';
    end if;
    update public.reservations set status = 'cancelada', closed_at = now() where id = res.id;
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, reservation_id, reason)
    values (op, 1, auth.uid(), who, 'cancelamento', item, res.qty, res.id, why) returning id into mov;

  elsif act = 'transferir' then
    if dest is null or dest = place or exists (select 1 from public.locations where id = dest and demo) then
      raise exception 'local_invalido';
    end if;
    perform private.put(item, place, -n);
    perform private.put(item, dest, n);
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, from_location, to_location, reason)
    values (op, 1, auth.uid(), who, 'transferencia', item, n, place, dest, why) returning id into mov;

  elsif act = 'ajuste' then
    n := (p ->> 'count')::integer;
    if n is null or n not between 0 and 9999 then
      raise exception 'quantidade_invalida';
    elsif length(why) < 3 then
      raise exception 'sem_motivo';
    elsif place is null or exists (select 1 from public.locations where id = place and demo) then
      raise exception 'local_invalido';
    end if;
    ln := private.drop_demo(op, ln, item, who);
    select coalesce(sum(qty) filter (where location_id = place), 0) into old from public.stock_levels where sku = item;
    if coalesce((select sum(qty) from public.stock_levels where sku = item), 0) - old + n
      < coalesce((select sum(qty) from public.reservations where sku = item and status = 'ativa'), 0) then
      raise exception 'tem_reserva';
    end if;
    if n <> old then
      perform private.put(item, place, n - old);
    end if;
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, delta, to_location, reason)
    values (op, ln, auth.uid(), who, 'ajuste', item, n, n - old, place, why) returning id into mov;

  elsif act = 'devolucao' then
    select * into sale from public.movements where id = (p ->> 'sale')::bigint and kind = 'venda' and sku = item;
    if sale.id is null then
      raise exception 'venda_nao_encontrada';
    end if;
    if n + coalesce((select sum(qty) from public.movements where sale_id = sale.id and kind = 'devolucao'), 0) > sale.qty then
      raise exception 'devolucao_maior';
    end if;
    place := coalesce(place, sale.from_location);
    perform private.put(item, place, n);
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, delta, to_location, sale_id, reason)
    values (op, 1, auth.uid(), who, 'devolucao', item, n, n, place, sale.id, why) returning id into mov;
  else
    raise exception 'acao_invalida';
  end if;
  return private.end_op(op, jsonb_build_object('sku', item, 'movement', mov, 'available', (select stock from public.variants where sku = item)));
end $$;

-- ---------- acessórios: cadastro ----------

/* descrição, encaixe, fotos e dados internos. Nunca mexe em saldo */
create function private.describe(item text, l jsonb, who text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a jsonb := jsonb_strip_nulls(coalesce(l -> 'attrs', '{}'));
  d jsonb := coalesce(l -> 'details', '{}');
  col text := nullif(trim(coalesce(l ->> 'color', '')), '');
  is_case boolean;
  mine text;
  twin text;
begin
  select p.brand = 'Capinhas' into is_case from public.variants v join public.products p on p.id = v.product_id where v.sku = item;
  if is_case and a <> '{}' then
    if nullif(trim(a ->> 'style'), '') is null or nullif(trim(a ->> 'material'), '') is null or col is null then
      raise exception 'capa_incompleta';
    elsif coalesce(a ->> 'design', '') not in ('lisa', 'estampada', 'conferir') then
      raise exception 'desenho_invalido';
    elsif a ->> 'design' = 'estampada' and nullif(trim(coalesce(a ->> 'print', '')), '') is null then
      raise exception 'sem_estampa';
    end if;
  end if;
  mine := case when a <> '{}' then private.identity(a, col) end;
  if mine is not null then
    -- dois cadastros iguais ao mesmo tempo passam um de cada vez
    perform pg_advisory_xact_lock(hashtextextended(mine, 0));
    select v.sku into twin from public.variants v
    where v.identity = mine and v.sku <> item and (
      not exists (select 1 from jsonb_array_elements(coalesce(l -> 'fits', '[]')))
      or not exists (select 1 from public.variant_fits f where f.sku = v.sku)
      or exists (select 1 from public.variant_fits f join jsonb_array_elements(l -> 'fits') x on x ->> 'model' = f.model_id where f.sku = v.sku))
    limit 1;
    if twin is not null then
      raise exception 'ja_existe:%', twin;
    end if;
  end if;
  update public.variants set
    attrs = a, color = col, identity = mine,
    photos = coalesce((select array_agg(x) from jsonb_array_elements_text(l -> 'photos') x), '{}')
  where sku = item;

  delete from public.variant_fits f where f.sku = item
    and not exists (select 1 from jsonb_array_elements(coalesce(l -> 'fits', '[]')) x where x ->> 'model' = f.model_id);
  insert into public.variant_fits (sku, model_id, proof, detail, by_email)
  select item, x ->> 'model', x ->> 'proof', trim(coalesce(x ->> 'detail', '')), who from jsonb_array_elements(coalesce(l -> 'fits', '[]')) x
  on conflict (sku, model_id) do update set proof = excluded.proof, detail = excluded.detail, by_email = excluded.by_email, at = now()
  where (public.variant_fits.proof, public.variant_fits.detail) is distinct from (excluded.proof, excluded.detail);

  insert into public.variant_details as t (sku, barcode, supplier, supplier_ref, package_code, min_stock, notes)
  values (item, nullif(trim(d ->> 'barcode'), ''), nullif(trim(d ->> 'supplier'), ''), nullif(trim(d ->> 'supplier_ref'), ''),
    nullif(trim(d ->> 'package_code'), ''), (d ->> 'min_stock')::integer, trim(coalesce(d ->> 'notes', '')))
  on conflict (sku) do update set barcode = excluded.barcode, supplier = excluded.supplier, supplier_ref = excluded.supplier_ref,
    package_code = excluded.package_code, min_stock = excluded.min_stock, notes = excluded.notes;
  -- quem não vê custo não apaga nem troca o que não viu
  if l ? 'cost' and private.sees_costs() then
    delete from public.variant_costs where sku = item;
    if l ->> 'cost' is not null then
      insert into public.variant_costs values (item, (l ->> 'cost')::numeric);
    end if;
  end if;
  perform private.sync_ready(item);
end $$;

create function public.save_variant(p jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
begin
  perform 1 from public.variants where sku = p ->> 'sku' for update;
  if not found then
    raise exception 'nao_encontrado';
  end if;
  perform private.describe(p ->> 'sku', p, who);
  if p ->> 'price' is not null then
    update public.variants set price = (p ->> 'price')::numeric where sku = p ->> 'sku';
  end if;
end $$;

/*
  Uma ou várias variações, com a entrada de cada uma, tudo ou nada.
  p: {product: {id, name, brand, art, note}, from_pending: sku|null,
      lines: [{sku?, isNew, attrs, color, fits, photos, details, cost, price, qty, location}]}
  Linha com isNew = false só dá entrada no SKU que já existe.
  from_pending: as peças saem do saldo a classificar na mesma operação.
*/
create function public.save_batch(op uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
  done jsonb := private.begin_op(op, p);
  prod jsonb := p -> 'product';
  source text := p ->> 'from_pending';
  total integer := 0;
  left_over integer;
  l jsonb;
  item text;
  n integer;
  ln integer := 1;
  skus jsonb := '[]';
begin
  if done is not null then
    return done;
  end if;
  if coalesce(jsonb_array_length(p -> 'lines'), 0) = 0 then
    raise exception 'sem_versao';
  end if;
  if source is not null then
    perform 1 from public.variants where sku = source for update;
    select qty into left_over from public.to_classify where sku = source for update;
    select sum(coalesce((x ->> 'qty')::integer, 0)) into total from jsonb_array_elements(p -> 'lines') x;
    if total > coalesce(left_over, 0) then
      raise exception 'mais_que_o_pendente';
    end if;
  end if;
  if prod is not null then
    insert into public.products (id, kind, brand, name, note, art, position)
    values (prod ->> 'id', 'accessory', prod ->> 'brand', prod ->> 'name', coalesce(prod ->> 'note', ''), prod ->> 'art',
      coalesce((select max(position) from public.products), 0) + 10)
    on conflict (id) do update set archived = false;
  end if;
  for l in select x from jsonb_array_elements(p -> 'lines') x loop
    n := coalesce((l ->> 'qty')::integer, 0);
    if n not between 0 and 9999 or (n = 0 and source is not null) then
      raise exception 'quantidade_invalida';
    end if;
    item := nullif(trim(coalesce(l ->> 'sku', '')), '');
    if coalesce((l ->> 'isNew')::boolean, true) then
      if item is null then
        loop
          item := (case prod ->> 'brand' when 'Capinhas' then 'CAP-' when 'Películas' then 'PEL-' else 'ACE-' end) || lpad(nextval('private.case_number')::text, 5, '0');
          exit when not exists (select 1 from public.variants where lower(sku) = lower(item));
        end loop;
      elsif item !~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$' then
        raise exception 'sku_invalido';
      elsif exists (select 1 from public.variants where lower(sku) = lower(item)) then
        raise exception 'sku_repetido:%', item;
      end if;
      -- entra vazia e com identidade própria; o saldo vem só pelo movimento logo abaixo
      insert into public.variants (sku, product_id, price, stock, active, attrs)
      values (item, prod ->> 'id', (l ->> 'price')::numeric, 0, true, jsonb_build_object('novo', item));
      perform private.describe(item, l, who);
    else
      select sku into item from public.variants where lower(sku) = lower(item) for update;
      if item is null then
        raise exception 'nao_encontrado';
      end if;
    end if;
    if n > 0 then
      if exists (select 1 from public.locations where id = (l ->> 'location')::bigint and demo) then
        raise exception 'local_invalido';
      end if;
      ln := private.drop_demo(op, ln, item, who);
      perform private.put(item, (l ->> 'location')::bigint, n);
      insert into public.movements (op, line, by_id, by_email, kind, sku, qty, delta, to_location, reason)
      values (op, ln, auth.uid(), who, case when source is null then 'entrada' else 'classificacao' end, item, n, n, (l ->> 'location')::bigint,
        case when source is null then trim(coalesce(p ->> 'reason', '')) else 'Veio de ' || source end);
      ln := ln + 1;
    end if;
    skus := skus || to_jsonb(item);
  end loop;
  if source is not null then
    update public.to_classify set qty = qty - total where sku = source;
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, pending_delta, reason)
    values (op, ln, auth.uid(), who, 'classificacao', source, total, -total, 'Identificadas');
  end if;
  return private.end_op(op, jsonb_build_object('skus', skus, 'pending', left_over - total));
end $$;

-- ---------- celulares ----------

/* acha ou cria a variação de cor e memória; combinação que a fonte não confirma pede conferência na caixa */
create function private.phone_variant(p jsonb, who text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  prod public.products;
  item text;
  g integer := (p ->> 'gb')::integer;
  r integer := (p ->> 'ram')::integer;
  col text := nullif(trim(coalesce(p ->> 'color', '')), '');
  cfg public.model_configs;
begin
  -- a trava é do produto: duas pessoas criando a mesma cor não criam duas linhas
  select * into prod from public.products where id = p ->> 'product' and kind = 'phone' for update;
  if not found then
    raise exception 'nao_encontrado';
  elsif g is null or col is null then
    raise exception 'configuracao_incompleta';
  end if;
  if prod.model_id is not null then
    if not private.valid_capacity(prod.id, g) then
      raise exception 'capacidade_invalida';
    end if;
    select * into cfg from public.model_configs c
    where c.model_id = prod.model_id and c.gb = g and private.plain(c.color) = private.plain(col) and (c.ram is null or r is null or c.ram = r)
    order by c.ram nulls last limit 1;
    if cfg.id is null then
      if not coalesce((p ->> 'confirmed')::boolean, false) then
        raise exception 'configuracao_nao_confirmada';
      end if;
      insert into public.model_configs (model_id, gb, ram, color, source, by_email) values (prod.model_id, g, r, col, 'loja', who) on conflict do nothing;
    else
      col := cfg.color;
      if cfg.ram is not null and r is null then
        if (select count(distinct c.ram) from public.model_configs c where c.model_id = prod.model_id and c.gb = g and private.plain(c.color) = private.plain(col)) > 1 then
          raise exception 'informe_a_ram';
        end if;
        r := cfg.ram;
      end if;
    end if;
  end if;
  select sku into item from public.variants
  where product_id = prod.id and gb = g and ram is not distinct from r and lower(color) = lower(col);
  if item is null then
    item := left(prod.id || '-' || g || coalesce('-' || r || 'ram', '') || '-' || private.slug(col), 90);
    insert into public.variants (sku, product_id, gb, ram, color, price, offer_price, offer_until, stock, active)
    select item, prod.id, g, r, col, coalesce((p ->> 'price')::numeric, s.price), case when p ->> 'price' is null then s.offer_price end,
      case when p ->> 'price' is null then s.offer_until end, 0, true
    from (select 1) one left join lateral (
      -- sem preço informado, vale o da mesma capacidade
      select v.price, v.offer_price, v.offer_until from public.variants v
      where v.product_id = prod.id and v.gb = g and (v.ram is null or v.ram is not distinct from r)
      order by (v.ram is not distinct from r) desc, v.color nulls first limit 1
    ) s on true
    where coalesce((p ->> 'price')::numeric, s.price) is not null;
    if not found then
      raise exception 'sem_preco';
    end if;
    insert into public.variant_details (sku, barcode) values (item, cfg.ean) on conflict do nothing;
  end if;
  return item;
end $$;

/*
  Cria (com entrada) ou corrige a ficha de um aparelho. Não vende, não reserva, não muda de situação.
  p: {id?, product, gb, ram, color, confirmed, price, condition, location, unit_price, photos, included, warranty_days,
      battery, battery_state, battery_on, cycles, marks, checks, parts, repairs, note, supplier, customer_says, notes,
      cost?, imei1, imei2, serie, hold, from_pending, inspect, inspect_notes}
*/
create function public.save_unit(op uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
  done jsonb := private.begin_op(op, p);
  item text;
  u public.units;
  was text;
  source text := p ->> 'from_pending';
  place bigint := (p ->> 'location')::bigint;
  c record;
  owner_unit record;
  prod public.products;
  pid text;
  coded boolean := false;
begin
  if done is not null then
    return done;
  end if;
  -- novo e seminovo são produtos separados com a mesma ficha: preço, garantia e saldo não se misturam
  select * into prod from public.products where id = p ->> 'product' and kind = 'phone' for update;
  if not found then
    raise exception 'nao_encontrado';
  end if;
  if (p ->> 'condition' = 'novo-lacrado' and prod.used) or (p ->> 'condition' in ('seminovo', 'recondicionado') and not prod.used) then
    if prod.model_id is null then
      raise exception 'condicao_do_produto';
    end if;
    select id into pid from public.products where kind = 'phone' and model_id = prod.model_id and used <> prod.used order by id limit 1;
    if pid is null then
      pid := prod.model_id || case when prod.used then '-novo' else '-seminovo' end;
      prod.used := not prod.used;
      prod.id := pid;
      prod.archived := false;
      insert into public.products select prod.*;
    end if;
    p := p || jsonb_build_object('product', pid);
  end if;
  -- aparelho na mão traz de volta o produto que tinha saído do catálogo
  update public.products set archived = false where id = p ->> 'product' and archived;
  item := private.phone_variant(p, who);
  if exists (select 1 from public.locations where id = place and (demo or archived)) or place is null then
    raise exception 'local_invalido';
  end if;
  if p ->> 'id' is not null then
    select * into u from public.units where id = (p ->> 'id')::bigint for update;
    if not found then
      raise exception 'nao_encontrado';
    end if;
    was := u.sku;
    if u.status in ('vendido', 'baixado') and u.sku <> item then
      raise exception 'aparelho_saiu';
    end if;
    if u.location_id <> place then
      raise exception 'use_transferir';
    end if;
  end if;

  if u.id is null then
    insert into public.units (code, sku, condition, status, location_id)
    values ('novo:' || op, item, p ->> 'condition', 'conferencia', place) returning * into u;
    update public.units set code = 'AP-' || lpad(u.id::text, greatest(5, length(u.id::text)), '0') where id = u.id returning * into u;
  end if;
  update public.units set
    sku = item, condition = p ->> 'condition', price = (p ->> 'unit_price')::numeric,
    photos = coalesce((select array_agg(x) from jsonb_array_elements_text(p -> 'photos') x), '{}'),
    included = trim(coalesce(p ->> 'included', '')), warranty_days = (p ->> 'warranty_days')::integer,
    battery = (p ->> 'battery')::integer, battery_state = coalesce(p ->> 'battery_state', 'nao-informado'),
    battery_on = (p ->> 'battery_on')::date, cycles = (p ->> 'cycles')::integer,
    marks = jsonb_strip_nulls(coalesce(p -> 'marks', '{}')), checks = jsonb_strip_nulls(coalesce(p -> 'checks', '{}')),
    parts = trim(coalesce(p ->> 'parts', '')), repairs = trim(coalesce(p ->> 'repairs', '')), note = trim(coalesce(p ->> 'note', ''))
  where id = u.id;
  insert into public.unit_details as d (unit_id, supplier, customer_says, notes)
  values (u.id, nullif(trim(p ->> 'supplier'), ''), trim(coalesce(p ->> 'customer_says', '')), trim(coalesce(p ->> 'notes', '')))
  on conflict (unit_id) do update set supplier = excluded.supplier, customer_says = excluded.customer_says, notes = excluded.notes;
  if p ? 'cost' and private.sees_costs() then
    delete from public.unit_costs where unit_id = u.id;
    if p ->> 'cost' is not null then
      insert into public.unit_costs values (u.id, (p ->> 'cost')::numeric);
    end if;
  end if;

  for c in select k, nullif(upper(regexp_replace(coalesce(p ->> k, ''), '[^0-9A-Za-z]', '', 'g')), '') as n from unnest(array['imei1', 'imei2', 'serie']) k loop
    if c.n is null then
      if exists (select 1 from public.unit_codes where unit_id = u.id and kind = c.k) then
        raise exception 'codigo_nao_se_apaga';
      end if;
      continue;
    end if;
    if c.k <> 'serie' and not private.valid_imei(c.n) then
      raise exception 'imei_invalido:%', c.k;
    end if;
    select x.unit_id, t.code, t.status into owner_unit from public.unit_codes x join public.units t on t.id = x.unit_id
    where x.space = case when c.k = 'serie' then 'serie' else 'imei' end and x.value = c.n and (x.unit_id <> u.id or x.kind <> c.k);
    if found then
      -- aparelho que volta é o mesmo de antes: devolução, não cadastro novo
      raise exception '%:%', case when owner_unit.status in ('vendido', 'baixado') and owner_unit.unit_id <> u.id then 'imei_de_vendido' else 'imei_repetido' end, owner_unit.code;
    end if;
    insert into public.unit_codes (unit_id, kind, value) values (u.id, c.k, c.n)
    on conflict (unit_id, kind) do update set value = excluded.value;
  end loop;
  coded := exists (select 1 from public.unit_codes where unit_id = u.id and kind in ('imei1', 'serie'));

  if was is null then
    if source is not null then
      perform 1 from public.variants where sku = source for update;
      update public.to_classify set qty = qty - 1 where sku = source and qty > 0;
      if not found then
        raise exception 'mais_que_o_pendente';
      end if;
      insert into public.movements (op, line, by_id, by_email, kind, sku, qty, pending_delta, reason)
      values (op, 2, auth.uid(), who, 'classificacao', source, 1, -1, 'Identificado como ' || u.code);
    end if;
    if coded and not coalesce((p ->> 'hold')::boolean, false) then
      update public.units set status = 'disponivel' where id = u.id;
    end if;
    insert into public.movements (op, line, by_id, by_email, kind, sku, unit_id, qty, delta, to_location, reason)
    values (op, 1, auth.uid(), who, case when source is null then 'entrada' else 'classificacao' end, item, u.id, 1, 1, place,
      case when coded then '' else 'Sem IMEI nem série: em conferência' end);
  elsif was <> item then
    insert into public.movements (op, line, by_id, by_email, kind, sku, unit_id, qty, reason)
    values (op, 1, auth.uid(), who, 'correcao', item, u.id, 1, 'Antes estava em ' || was);
  end if;
  if coalesce((p ->> 'inspect')::boolean, false) then
    insert into public.inspections (unit_id, by_email, battery, cycles, marks, checks, notes)
    select u.id, who, t.battery, t.cycles, t.marks, t.checks, trim(coalesce(p ->> 'inspect_notes', '')) from public.units t where t.id = u.id;
  end if;
  return private.end_op(op, jsonb_build_object('id', u.id, 'code', u.code, 'sku', item, 'status', (select status from public.units where id = u.id)));
end $$;

/*
  p: {unit, action, location, reason, reservation, customer, until}
  action: reservar | cancelar | vender | baixar | devolver | transferir | liberar | conferir | manutencao
*/
create function public.unit_move(op uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
  done jsonb := private.begin_op(op, p);
  act text := p ->> 'action';
  why text := trim(coalesce(p ->> 'reason', ''));
  dest bigint := (p ->> 'location')::bigint;
  u public.units;
  res public.reservations;
  sale bigint;
  mov bigint;
begin
  if done is not null then
    return done;
  end if;
  select * into u from public.units where id = (p ->> 'unit')::bigint for update;
  if not found then
    raise exception 'nao_encontrado';
  end if;
  select * into res from public.reservations where unit_id = u.id and status = 'ativa' for update;

  if act = 'reservar' then
    if u.status <> 'disponivel' then
      raise exception 'aparelho_indisponivel';
    end if;
    insert into public.reservations (sku, unit_id, qty, customer, until, by_email)
    values (u.sku, u.id, 1, trim(coalesce(p ->> 'customer', '')), (p ->> 'until')::date, who) returning * into res;
    update public.units set status = 'reservado' where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, reservation_id, reason)
    values (op, auth.uid(), who, 'reserva', u.sku, u.id, 1, res.id, why) returning id into mov;

  elsif act = 'cancelar' then
    if res.id is null then
      raise exception 'reserva_encerrada';
    end if;
    update public.reservations set status = 'cancelada', closed_at = now() where id = res.id;
    update public.units set status = 'disponivel' where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, reservation_id, reason)
    values (op, auth.uid(), who, 'cancelamento', u.sku, u.id, 1, res.id, why) returning id into mov;

  elsif act = 'vender' then
    if u.status = 'reservado' then
      -- só vende o reservado quem abriu a reserva dele
      if res.id is distinct from (p ->> 'reservation')::bigint then
        raise exception 'aparelho_reservado';
      end if;
      update public.reservations set status = 'vendida', closed_at = now() where id = res.id;
    elsif u.status <> 'disponivel' then
      raise exception 'aparelho_indisponivel';
    end if;
    update public.units set status = 'vendido' where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, delta, from_location, reservation_id, reason)
    values (op, auth.uid(), who, 'venda', u.sku, u.id, 1, -1, u.location_id, res.id, why) returning id into mov;

  elsif act = 'baixar' then
    if u.status not in ('disponivel', 'conferencia', 'manutencao') then
      raise exception 'aparelho_indisponivel';
    elsif length(why) < 3 then
      raise exception 'sem_motivo';
    end if;
    update public.units set status = 'baixado' where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, delta, from_location, reason)
    values (op, auth.uid(), who, 'baixa', u.sku, u.id, 1, -1, u.location_id, why) returning id into mov;

  elsif act = 'devolver' then
    if u.status not in ('vendido', 'baixado') then
      raise exception 'aparelho_na_loja';
    end if;
    select max(id) into sale from public.movements where unit_id = u.id and kind = 'venda';
    dest := coalesce(dest, u.location_id);
    -- volta para conferência: ninguém sabe o que aconteceu com ele lá fora
    update public.units set status = 'conferencia', location_id = dest where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, delta, to_location, sale_id, reason)
    values (op, auth.uid(), who, 'devolucao', u.sku, u.id, 1, 1, dest, sale, why) returning id into mov;

  elsif act = 'transferir' then
    if u.status in ('vendido', 'baixado') then
      raise exception 'aparelho_saiu';
    elsif dest is null or dest = u.location_id or not exists (select 1 from public.locations where id = dest and not demo and not archived) then
      raise exception 'local_invalido';
    end if;
    update public.units set location_id = dest where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, from_location, to_location, reason)
    values (op, auth.uid(), who, 'transferencia', u.sku, u.id, 1, u.location_id, dest, why) returning id into mov;

  elsif act in ('liberar', 'conferir', 'manutencao') then
    if u.status not in ('disponivel', 'conferencia', 'manutencao') then
      raise exception 'aparelho_indisponivel';
    elsif act = 'liberar' and not exists (select 1 from public.unit_codes where unit_id = u.id and kind in ('imei1', 'serie')) then
      raise exception 'sem_imei';
    end if;
    update public.units set status = case act when 'liberar' then 'disponivel' when 'conferir' then 'conferencia' else 'manutencao' end where id = u.id;
    insert into public.movements (op, by_id, by_email, kind, sku, unit_id, qty, reason)
    values (op, auth.uid(), who, 'situacao', u.sku, u.id, 1, trim(case act when 'liberar' then 'Liberado para venda' when 'conferir' then 'Em conferência' else 'Em manutenção' end || '. ' || why))
    returning id into mov;
  else
    raise exception 'acao_invalida';
  end if;
  return private.end_op(op, jsonb_build_object('id', u.id, 'movement', mov, 'status', (select status from public.units where id = u.id)));
end $$;

/* para a leitura do código no balcão: acha também o que já saiu */
create function public.find_unit(q text) returns table (id bigint, code text, status text, product_id text)
language sql stable security definer set search_path = ''
as $$
  select distinct u.id, u.code, u.status, v.product_id
  from public.units u join public.variants v on v.sku = u.sku left join public.unit_codes c on c.unit_id = u.id
  where private.is_staff() and length(regexp_replace(q, '[^0-9A-Za-z]', '', 'g')) >= 4
    and (c.value = upper(regexp_replace(q, '[^0-9A-Za-z]', '', 'g')) or upper(u.code) = upper(trim(q)))
$$;

-- ---------- produto, fichas e locais ----------

drop function public.move_stock(text, integer);

/*
  Dados do produto e das versões de memória. Saldo não entra aqui, de propósito.
  Versão com histórico não se apaga: sai do site.
*/
create or replace function public.save_product(p jsonb, is_new boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  pid text := p ->> 'id';
  gone text;
begin
  perform private.staff_email();
  if coalesce(jsonb_array_length(p -> 'variants'), 0) = 0 then
    raise exception 'sem_versao';
  end if;
  if is_new then
    insert into public.products
    select r.* from jsonb_populate_record(null::public.products, p - 'variants' || '{"archived": false}') r;
  else
    update public.products t set
      brand = r.brand, name = r.name, note = r.note, art = r.art, glyph = r.glyph, sub = r.sub, tier = r.tier,
      inches = r.inches, mp = r.mp, mah = r.mah, net = r.net, used = r.used, folds = r.folds,
      warranty_days = r.warranty_days, position = r.position, model_id = r.model_id, archived = false
    from jsonb_populate_record(null::public.products, p - 'variants') r
    where t.id = pid;
    if not found then
      raise exception 'nao_encontrado';
    end if;
  end if;
  for gone in select jsonb_array_elements_text(coalesce(p -> 'removed', '[]')) loop
    if exists (select 1 from public.movements where sku = gone) or exists (select 1 from public.units where sku = gone) then
      raise exception 'tem_historico';
    end if;
    delete from public.variants where product_id = pid and sku = gone;
  end loop;
  update public.variants v set price = r.price, active = r.active
  from jsonb_populate_recordset(null::public.variants, p -> 'variants') r
  where v.sku = r.sku and v.product_id = pid;
  insert into public.variants (sku, product_id, gb, ram, color, price, stock, active)
  select r.sku, pid, r.gb, r.ram, r.color, r.price, 0, r.active
  from jsonb_populate_recordset(null::public.variants, p -> 'variants') r
  where not exists (select 1 from public.variants v where v.sku = r.sku and v.product_id = pid);
end $$;

/* com histórico, arquiva; sem histórico, apaga */
create function public.remove_product(pid text) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.staff_email();
  if not exists (select 1 from public.products where id = pid) then
    raise exception 'nao_encontrado';
  end if;
  if exists (select 1 from public.movements m join public.variants v on v.sku = m.sku where v.product_id = pid) then
    update public.products set archived = true where id = pid;
    return 'arquivado';
  end if;
  delete from public.products where id = pid;
  return 'excluido';
end $$;

/* liga produtos à ficha de mesmo código */
create function private.link_models() returns void
language sql security definer set search_path = ''
as $$ update public.products p set model_id = p.id where p.kind = 'phone' and p.model_id is null and exists (select 1 from public.phone_models m where m.id = p.id) $$;

/*
  Carga de fichas verificadas (public/fichas.json). Repetir é seguro: só entra o que falta.
  O que já existe e difere não é trocado; volta na lista para a pessoa decidir campo a campo.
*/
create function private.load_models(list jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  m jsonb;
  added integer := 0;
  filled integer := 0;
  diffs jsonb := '[]';
  cur public.phone_models;
  f record;
begin
  for m in select x from jsonb_array_elements(list) x loop
    select * into cur from public.phone_models where id = m ->> 'id' for update;
    if not found then
      insert into public.phone_models (id, brand, name, region, note, codes, capacities, colors, specs)
      values (m ->> 'id', m ->> 'brand', m ->> 'name', m ->> 'region', coalesce(m ->> 'note', ''),
        array(select jsonb_array_elements_text(m -> 'codes')), array(select jsonb_array_elements_text(m -> 'capacities')::integer),
        array(select jsonb_array_elements_text(m -> 'colors')), m -> 'specs');
      insert into public.model_evidence (model_id, sources, pending) values (m ->> 'id', m -> 'sources', m -> 'pending');
      added := added + 1;
    else
      for f in select key, value from jsonb_each(m -> 'specs') loop
        if not cur.specs ? f.key then
          update public.phone_models set specs = specs || jsonb_build_object(f.key, f.value) where id = cur.id;
          update public.model_evidence set pending = pending - f.key where model_id = cur.id;
          filled := filled + 1;
        elsif cur.specs -> f.key <> f.value then
          diffs := diffs || jsonb_build_object('model', cur.id, 'field', f.key, 'now', cur.specs -> f.key, 'next', f.value);
        end if;
      end loop;
    end if;
    insert into public.model_configs (model_id, gb, ram, color, code, ean)
    select m ->> 'id', (c ->> 'gb')::integer, (c ->> 'ram')::integer, c ->> 'color', c ->> 'code', c ->> 'ean' from jsonb_array_elements(m -> 'configs') c
    on conflict do nothing;
  end loop;
  perform private.link_models();
  return jsonb_build_object('added', added, 'filled', filled, 'diffs', diffs);
end $$;

create function public.load_models(list jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$ begin perform private.staff_email(); return private.load_models(list); end $$;

/* p: {id, brand, name, region, note, codes, capacities, colors, specs, sources, pending, configs: [novas], is_new, source: texto do que mudou} */
create function public.save_model(p jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
  mid text := p ->> 'id';
  old public.phone_models;
  changed jsonb;
begin
  select * into old from public.phone_models where id = mid for update;
  if coalesce((p ->> 'is_new')::boolean, false) then
    if old.id is not null then
      raise exception 'ja_existe:%', mid;
    end if;
    insert into public.phone_models (id, brand, name, region) values (mid, p ->> 'brand', p ->> 'name', p ->> 'region');
    insert into public.model_evidence (model_id) values (mid);
  elsif old.id is null then
    raise exception 'nao_encontrado';
  end if;
  update public.phone_models set
    brand = p ->> 'brand', name = p ->> 'name', region = p ->> 'region', note = coalesce(p ->> 'note', ''),
    codes = array(select jsonb_array_elements_text(p -> 'codes')), capacities = array(select jsonb_array_elements_text(p -> 'capacities')::integer),
    colors = array(select jsonb_array_elements_text(p -> 'colors')), specs = jsonb_strip_nulls(p -> 'specs')
  where id = mid;
  -- quem mexeu em cada campo, quando e com base em quê
  select jsonb_object_agg(k, jsonb_build_object('source', coalesce(nullif(trim(p ->> 'source'), ''), 'Conferência da loja'), 'by', who, 'on', private.today())) into changed
  from (select jsonb_object_keys(jsonb_strip_nulls(p -> 'specs') || coalesce(old.specs, '{}')) k) q
  where p -> 'specs' -> k is distinct from old.specs -> k and not coalesce((p ->> 'official')::boolean, false);
  update public.model_evidence set
    sources = coalesce(p -> 'sources', sources), pending = coalesce(p -> 'pending', pending), fields = fields || coalesce(changed, '{}')
  where model_id = mid;
  insert into public.model_configs (model_id, gb, ram, color, code, ean, source, by_email)
  select mid, (c ->> 'gb')::integer, (c ->> 'ram')::integer, c ->> 'color', c ->> 'code', c ->> 'ean', coalesce(c ->> 'source', 'loja'), who
  from jsonb_array_elements(coalesce(p -> 'configs', '[]')) c
  on conflict do nothing;
  perform private.link_models();
end $$;

create function public.save_location(place bigint, title text, archive boolean default false) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare out_id bigint;
begin
  perform private.staff_email();
  if place is null then
    insert into public.locations (name) values (trim(title)) returning id into out_id;
    return out_id;
  end if;
  if archive and (exists (select 1 from public.stock_levels where location_id = place and qty > 0)
    or exists (select 1 from public.units where location_id = place and status not in ('vendido', 'baixado'))) then
    raise exception 'local_com_saldo';
  end if;
  update public.locations set name = trim(title), archived = archive where id = place and not demo returning id into out_id;
  if out_id is null then
    raise exception 'nao_encontrado';
  end if;
  return out_id;
end $$;

-- ---------- saldo antigo ----------

/*
  Leva o saldo que estava solto na variação para o lugar certo, uma vez só.
  Capinhas e celulares: a classificar. Demais acessórios: um local.
  Rodar de novo não duplica: quem já tem histórico fica de fora.
*/
create function private.adopt_stock() returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v record;
  fake boolean := coalesce((select demo from public.settings), true);
  place bigint;
  n integer := 0;
begin
  perform private.link_models();
  select id into place from public.locations where demo = fake order by id limit 1;
  for v in select x.sku, x.stock, p.kind, p.brand from public.variants x join public.products p on p.id = x.product_id
    where x.stock > 0 and not exists (select 1 from public.movements m where m.sku = x.sku) order by x.sku for update of x loop
    if v.kind = 'phone' or v.brand = 'Capinhas' then
      insert into public.movements (op, by_email, kind, sku, qty, pending_delta, reason)
      values (gen_random_uuid(), 'migração', 'migracao', v.sku, v.stock, v.stock, case when fake then 'Saldo de demonstração a classificar' else 'Saldo a classificar' end);
      insert into public.to_classify values (v.sku, v.stock, fake);
    else
      insert into public.movements (op, by_email, kind, sku, qty, delta, to_location, reason)
      values (gen_random_uuid(), 'migração', 'migracao', v.sku, v.stock, v.stock, place, case when fake then 'Saldo de demonstração' else 'Saldo anterior' end);
      insert into public.stock_levels values (v.sku, place, v.stock);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

/* o dono tira de uma vez tudo o que ainda é fictício */
create function public.clear_demo() returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  who text := private.staff_email();
  op uuid := gen_random_uuid();
  ln integer := 1;
  r record;
begin
  if not private.is_owner() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  for r in select l.sku from public.stock_levels l join public.locations p on p.id = l.location_id where p.demo order by l.sku loop
    perform 1 from public.variants where sku = r.sku for update;
    ln := private.drop_demo(op, ln, r.sku, who);
  end loop;
  for r in select sku, qty from public.to_classify where demo and qty > 0 order by sku for update loop
    update public.to_classify set qty = 0 where sku = r.sku;
    insert into public.movements (op, line, by_id, by_email, kind, sku, qty, pending_delta, reason)
    values (op, ln, auth.uid(), who, 'demonstracao', r.sku, r.qty, -r.qty, 'Saldo de demonstração retirado');
    ln := ln + 1;
  end loop;
  return ln - 1;
end $$;

/* o aviso de demonstração só sai do site quando não resta saldo fictício */
create function private.check_demo() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.demo and not new.demo and (
    exists (select 1 from public.stock_levels l join public.locations p on p.id = l.location_id where p.demo)
    or exists (select 1 from public.to_classify where demo and qty > 0)
  ) then
    raise exception 'saldo_demonstracao';
  end if;
  return new;
end $$;
create trigger demonstracao before update of demo on public.settings for each row execute function private.check_demo();

-- ---------- regras de acesso ----------

do $$
declare t text;
begin
  foreach t in array array['phone_models', 'model_evidence', 'model_configs', 'variant_details', 'variant_costs', 'variant_fits', 'locations', 'stock_levels',
    'to_classify', 'units', 'unit_codes', 'unit_details', 'unit_costs', 'inspections', 'reservations', 'movements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "só a equipe" on public.%I for select to authenticated using ((select private.%s()))', t,
      case when t like '%\_costs' then 'sees_costs' else 'is_staff' end);
  end loop;
end $$;
alter table private.operations enable row level security;

-- ninguém escreve direto: saldo, cadastro e histórico só pelas funções acima
revoke insert, update, delete on public.products, public.variants from authenticated;
grant update (price, offer_price, offer_until, active) on public.variants to authenticated;
drop policy "equipe cria" on public.products;
drop policy "equipe altera" on public.products;
drop policy "equipe exclui" on public.products;
drop policy "equipe cria" on public.variants;
drop policy "equipe exclui" on public.variants;

grant update (costs) on public.staff to authenticated;
create policy "dono libera custo" on public.staff for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

-- o público lê: ficha de fábrica, encaixe e o aparelho à venda, coluna por coluna
grant select on public.phone_models to anon;
grant select (sku, model_id) on public.variant_fits to anon;
grant select (code, sku, condition, status, price, photos, included, warranty_days, battery, battery_state, battery_on, cycles, marks, checks, parts, repairs, note) on public.units to anon;
create policy "vitrine" on public.phone_models for select to anon using (true);
create policy "vitrine" on public.variant_fits for select to anon using (exists (select 1 from public.variants v where v.sku = variant_fits.sku and v.active and v.ready));
create policy "vitrine" on public.units for select to anon using (status = 'disponivel' and exists (select 1 from public.variants v where v.sku = units.sku and v.active));
drop policy "vitrine" on public.variants;
create policy "vitrine" on public.variants for select to anon using (active and ready);
drop policy "vitrine" on public.products;
create policy "vitrine" on public.products for select to anon
  using (not archived and exists (select 1 from public.variants v where v.product_id = id and v.active and v.ready));

drop policy "leitura com conta" on public.variants;
create policy "leitura com conta" on public.variants for select to authenticated using ((active and ready) or (select private.is_staff()));
drop policy "leitura com conta" on public.products;
create policy "leitura com conta" on public.products for select to authenticated
  using ((select private.is_staff()) or (not archived and exists (select 1 from public.variants v where v.product_id = id and v.active and v.ready)));

grant execute on function public.stock_move(uuid, jsonb), public.save_variant(jsonb), public.save_batch(uuid, jsonb), public.save_unit(uuid, jsonb), public.unit_move(uuid, jsonb),
  public.find_unit(text), public.remove_product(text), public.load_models(jsonb), public.save_model(jsonb), public.save_location(bigint, text, boolean), public.clear_demo() to authenticated;

-- ---------- fotos ----------

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('fotos', 'fotos', true, 2097152, array['image/webp', 'image/jpeg']) on conflict (id) do nothing;
    create policy "equipe envia fotos" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and (select private.is_staff()));
    create policy "equipe vê fotos" on storage.objects for select to authenticated using (bucket_id = 'fotos' and (select private.is_staff()));
    create policy "equipe apaga fotos" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and (select private.is_staff()));
  end if;
end $$;

select private.adopt_stock();
