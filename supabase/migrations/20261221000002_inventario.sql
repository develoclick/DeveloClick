-- Microapp de inventario
-- Principio: las existencias nunca se editan. Son el resultado de movimientos
-- que solo se añaden, y cada movimiento guarda el saldo resultante (kardex).

create type public.movement_type as enum ('initial', 'in', 'out', 'adjust');

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create unique index categories_name_idx on public.categories (org_id, lower(name));

create table public.products (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  sku text check (char_length(sku) between 1 and 60),
  barcode text check (char_length(barcode) between 1 and 60),
  unit text not null default 'unidad' check (char_length(unit) between 1 and 20),
  cost numeric(14, 4) not null default 0 check (cost >= 0),
  price numeric(14, 4) not null default 0 check (price >= 0),
  min_stock numeric(14, 3) not null default 0 check (min_stock >= 0),
  stock numeric(14, 3) not null default 0 check (stock >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Columna calculada para filtrar "por reponer" con índice.
  needs_restock boolean generated always as (min_stock > 0 and stock <= min_stock) stored,
  unique (org_id, id),
  -- FK compuesta: imposible apuntar a la categoría de otra empresa.
  foreign key (org_id, category_id) references public.categories (org_id, id)
    on delete set null (category_id)
);
create unique index products_sku_idx on public.products (org_id, lower(sku)) where sku is not null;
create unique index products_barcode_idx on public.products (org_id, barcode) where barcode is not null;
create index products_list_idx on public.products (org_id, name) where archived_at is null;
create index products_restock_idx on public.products (org_id, name) where archived_at is null and needs_restock;
create index products_category_idx on public.products (org_id, category_id);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  product_id uuid not null,
  type public.movement_type not null,
  quantity numeric(14, 3) not null, -- con signo: negativo resta
  stock_after numeric(14, 3) not null check (stock_after >= 0),
  unit_cost numeric(14, 4) check (unit_cost >= 0),
  note text check (char_length(note) <= 300),
  created_by uuid references auth.users (id) on delete set null,
  created_by_email text,
  created_at timestamptz not null default now(),
  foreign key (org_id, product_id) references public.products (org_id, id) on delete cascade
);
create index movements_org_idx on public.stock_movements (org_id, id desc);
create index movements_product_idx on public.stock_movements (product_id, id desc);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
revoke all on public.categories, public.products, public.stock_movements from anon, authenticated;

grant select, delete on public.categories to authenticated;
grant insert (org_id, name), update (name) on public.categories to authenticated;
grant select on public.products, public.stock_movements to authenticated;
-- Sin `stock`, `org_id` ni INSERT directo: el alta pasa por la función que
-- aplica el límite del plan y registra el stock inicial.
grant update (category_id, name, sku, barcode, unit, cost, price, min_stock, archived_at)
  on public.products to authenticated;

create policy categories_select on public.categories for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'inventario'));
create policy categories_insert on public.categories for insert to authenticated
  with check (private.can_write(org_id) and private.has_app(org_id, 'inventario'));
create policy categories_update on public.categories for update to authenticated
  using (private.can_write(org_id) and private.has_app(org_id, 'inventario'))
  with check (private.can_write(org_id) and private.has_app(org_id, 'inventario'));
create policy categories_delete on public.categories for delete to authenticated
  using (private.can_manage(org_id) and private.has_app(org_id, 'inventario'));

create policy products_select on public.products for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'inventario'));
create policy products_update on public.products for update to authenticated
  using (private.can_write(org_id) and private.has_app(org_id, 'inventario'))
  with check (private.can_write(org_id) and private.has_app(org_id, 'inventario'));

create policy movements_select on public.stock_movements for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'inventario'));

create function private.assert_inventory_write(p_org uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_write(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if not private.has_app(p_org, 'inventario') then raise exception 'app_no_contratada' using errcode = '42501'; end if;
end $$;

create function private.apply_movement(
  p_org uuid, p_product uuid, p_type public.movement_type, p_delta numeric, p_unit_cost numeric, p_note text)
returns numeric language plpgsql security definer set search_path = '' as $$
declare v_after numeric;
begin
  -- El UPDATE bloquea la fila: dos salidas simultáneas no pueden vender lo mismo.
  begin
    update public.products set stock = stock + p_delta, updated_at = now()
    where id = p_product and org_id = p_org returning stock into v_after;
  exception when check_violation then
    raise exception 'stock_insuficiente' using errcode = 'P0001';
  end;
  if v_after is null then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  insert into public.stock_movements
    (org_id, product_id, type, quantity, stock_after, unit_cost, note, created_by, created_by_email)
  values (p_org, p_product, p_type, p_delta, v_after, p_unit_cost, nullif(btrim(p_note), ''), auth.uid(),
    (select email from public.memberships where org_id = p_org and user_id = auth.uid()));
  return v_after;
end $$;

-- in/out: p_quantity es la cantidad movida. adjust: p_quantity es lo contado.
create function public.record_movement(
  p_org uuid, p_product uuid, p_type public.movement_type, p_quantity numeric,
  p_unit_cost numeric default null, p_note text default null)
returns numeric language plpgsql security definer set search_path = '' as $$
declare v_current numeric; v_delta numeric; v_after numeric;
begin
  perform private.assert_inventory_write(p_org);
  if p_type = 'initial' or p_quantity is null or p_quantity < 0 or (p_type <> 'adjust' and p_quantity = 0) then
    raise exception 'cantidad_invalida' using errcode = 'P0001';
  end if;
  select stock into v_current from public.products
  where id = p_product and org_id = p_org and archived_at is null for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  v_delta := case p_type when 'in' then p_quantity when 'out' then -p_quantity else p_quantity - v_current end;
  if v_delta = 0 then raise exception 'sin_cambios' using errcode = 'P0001'; end if;
  v_after := private.apply_movement(p_org, p_product, p_type, v_delta, p_unit_cost, p_note);
  -- El costo vigente pasa a ser el de la última compra.
  if p_type = 'in' and p_unit_cost is not null then
    update public.products set cost = p_unit_cost where id = p_product and org_id = p_org;
  end if;
  return v_after;
end $$;

-- Alta de uno o muchos productos. Todo o nada: si una fila falla no entra ninguna.
create function public.create_products(p_org uuid, p_items jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_item jsonb; v_product uuid; v_category uuid; v_count integer := 0; v_cat_name text;
begin
  perform private.assert_inventory_write(p_org);
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 2000 then
    raise exception 'cantidad_invalida' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('productos:' || p_org::text, 0));
  if (select count(*) from public.products where org_id = p_org and archived_at is null)
     + jsonb_array_length(p_items) > private.max_products(p_org) then
    raise exception 'limite_productos' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_count := v_count + 1;
    v_category := null;
    v_cat_name := nullif(btrim(v_item ->> 'category'), '');
    if v_cat_name is not null then
      insert into public.categories (org_id, name) values (p_org, v_cat_name)
      on conflict (org_id, lower(name)) do nothing;
      select id into v_category from public.categories where org_id = p_org and lower(name) = lower(v_cat_name);
    end if;
    begin
      insert into public.products (org_id, category_id, name, sku, barcode, unit, cost, price, min_stock)
      values (p_org, v_category, btrim(v_item ->> 'name'),
        nullif(btrim(v_item ->> 'sku'), ''), nullif(btrim(v_item ->> 'barcode'), ''),
        coalesce(nullif(btrim(v_item ->> 'unit'), ''), 'unidad'),
        coalesce((v_item ->> 'cost')::numeric, 0), coalesce((v_item ->> 'price')::numeric, 0),
        coalesce((v_item ->> 'min_stock')::numeric, 0))
      returning id into v_product;
    exception
      when unique_violation then
        raise exception 'codigo_repetido' using errcode = 'P0001', detail = v_count::text;
    end;
    if coalesce((v_item ->> 'stock')::numeric, 0) > 0 then
      perform private.apply_movement(p_org, v_product, 'initial', (v_item ->> 'stock')::numeric,
        (v_item ->> 'cost')::numeric, 'Stock inicial');
    end if;
  end loop;
  perform private.log(p_org, 'crear', 'producto', null, jsonb_build_object('cantidad', v_count));
  return v_count;
end $$;

-- Resumen del panel. SECURITY INVOKER: se aplica el RLS de quien consulta.
create function public.inventory_summary(p_org uuid)
returns table (products bigint, restock bigint, stock_cost numeric, stock_price numeric)
language sql stable security invoker set search_path = '' as $$
  select count(*), count(*) filter (where needs_restock),
    coalesce(sum(stock * cost), 0), coalesce(sum(stock * price), 0)
  from public.products where org_id = p_org and archived_at is null
$$;

create function private.guard_product() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Reactivar un producto archivado también cuenta para el límite del plan.
  if old.archived_at is not null and new.archived_at is null then
    perform pg_advisory_xact_lock(hashtextextended('productos:' || new.org_id::text, 0));
    if (select count(*) from public.products where org_id = new.org_id and archived_at is null)
       >= private.max_products(new.org_id) then
      raise exception 'limite_productos' using errcode = 'P0001';
    end if;
  end if;
  new.updated_at := now();
  if (old.name, old.sku, old.barcode, old.cost, old.price, old.min_stock, old.archived_at)
     is distinct from (new.name, new.sku, new.barcode, new.cost, new.price, new.min_stock, new.archived_at) then
    perform private.log(new.org_id,
      case when old.archived_at is null and new.archived_at is not null then 'archivar'
           when old.archived_at is not null and new.archived_at is null then 'reactivar' else 'editar' end,
      'producto', new.id::text,
      jsonb_build_object('nombre', new.name,
        'antes', jsonb_build_object('costo', old.cost, 'precio', old.price, 'minimo', old.min_stock),
        'despues', jsonb_build_object('costo', new.cost, 'precio', new.price, 'minimo', new.min_stock)));
  end if;
  return new;
end $$;
create trigger products_guard before update on public.products
  for each row execute function private.guard_product();

grant execute on function
  public.record_movement(uuid, uuid, public.movement_type, numeric, numeric, text),
  public.create_products(uuid, jsonb), public.inventory_summary(uuid) to authenticated;
revoke execute on function
  public.record_movement(uuid, uuid, public.movement_type, numeric, numeric, text),
  public.create_products(uuid, jsonb), public.inventory_summary(uuid) from public, anon;

-- Kardex legible. security_invoker: la vista aplica el RLS de quien consulta.
create view public.movement_log with (security_invoker = true) as
  select m.id, m.org_id, m.product_id, p.name as product_name, p.sku as product_sku, p.unit as product_unit,
    m.type, m.quantity, m.stock_after, m.unit_cost, m.note, m.created_by_email, m.created_at
  from public.stock_movements m
  join public.products p on p.org_id = m.org_id and p.id = m.product_id;
revoke all on public.movement_log from anon, authenticated;
grant select on public.movement_log to authenticated;
