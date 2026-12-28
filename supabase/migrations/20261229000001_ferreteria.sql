-- Ferretería: presentaciones y precio por mayor, compras a proveedores y devoluciones.
-- Solo añade: la versión anterior de la web sigue funcionando con esto aplicado.

-- ------------------------------------- Presentaciones y precio por mayor

-- El stock y el costo se llevan siempre en la unidad del producto; una caja es solo otra forma de venderlo o comprarlo.
create table public.product_units (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  product_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  -- Cuántas unidades del producto contiene.
  factor numeric(12, 3) not null check (factor > 0 and factor <> 1),
  price numeric(14, 4) not null check (price > 0),
  created_at timestamptz not null default now(),
  -- No se borra: así una cotización que la usaba se rechaza en vez de descontar una unidad por caja.
  removed_at timestamptz,
  foreign key (org_id, product_id) references public.products (org_id, id) on delete cascade
);
create unique index product_units_name_idx on public.product_units (org_id, product_id, lower(name)) where removed_at is null;
create index product_units_product_idx on public.product_units (org_id, product_id);
-- Sin acceso directo: se leen en product_list y se guardan con save_product_units.
alter table public.product_units enable row level security;
revoke all on public.product_units from anon, authenticated;

alter table public.products
  add column wholesale_price numeric(14, 4) check (wholesale_price > 0),
  -- Desde cuántas unidades rige. Nulo: solo para clientes con precio por mayor.
  add column wholesale_from numeric(14, 3) check (wholesale_from > 0),
  add constraint products_wholesale_check check (wholesale_from is null or wholesale_price is not null);

-- «Precio al maestro»: a este cliente se le cobra siempre el precio por mayor.
alter table public.customers add column wholesale boolean not null default false;
grant insert (wholesale), update (wholesale) on public.customers to authenticated;

-- Quien tiene tope de descuento no se lo salta marcando a un cliente como mayorista.
create function private.guard_customer_wholesale() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.wholesale is distinct from (case when tg_op = 'UPDATE' then old.wholesale else false end)
    and private.my_max_discount(new.org_id) is not null then
    raise exception 'mayorista_solo_admin' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger customers_wholesale_guard before insert or update of wholesale on public.customers
  for each row execute function private.guard_customer_wholesale();

-- La unidad del producto no puede llamarse igual que una de sus presentaciones.
create function private.guard_product_unit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.product_units where org_id = new.org_id and product_id = new.id and removed_at is null and lower(name) = lower(btrim(new.unit))) then
    raise exception 'presentacion_repetida' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger products_unit_guard before update of unit on public.products
  for each row when (old.unit is distinct from new.unit) execute function private.guard_product_unit();

-- Cuántas unidades del stock son una de `p_unit`. Nulo si el producto tuvo presentaciones y ese nombre no es ninguna.
-- Sin presentaciones la unidad es solo texto, como siempre: vale 1.
create function private.unit_factor(p_org uuid, p_product uuid, p_unit text) returns numeric
language sql stable security definer set search_path = '' as $$
  select case
    when p_product is null or not exists (select 1 from public.product_units where org_id = p_org and product_id = p_product) then 1
    when exists (select 1 from public.products where org_id = p_org and id = p_product and lower(btrim(unit)) = lower(btrim(p_unit))) then 1
    else (select factor from public.product_units where org_id = p_org and product_id = p_product and removed_at is null and lower(name) = lower(btrim(p_unit))) end
$$;

-- Precio que toca por esa presentación, cantidad y cliente: el menor entre el suyo y el de por mayor, si rige.
-- lib/precios.ts hace la misma cuenta en pantalla.
create function private.list_price(p_org uuid, p_product uuid, p_unit text, p_quantity numeric, p_customer uuid) returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare v_p public.products; v_u public.product_units; v_price numeric;
begin
  select * into v_p from public.products where id = p_product and org_id = p_org;
  if not found then return null; end if;
  if lower(btrim(p_unit)) <> lower(btrim(v_p.unit)) then
    select * into v_u from public.product_units where org_id = p_org and product_id = p_product and removed_at is null and lower(name) = lower(btrim(p_unit));
  end if;
  v_price := nullif(coalesce(v_u.price, v_p.price), 0);
  if v_p.wholesale_price is not null and (p_quantity * coalesce(v_u.factor, 1) >= v_p.wholesale_from
    or exists (select 1 from public.customers where id = p_customer and org_id = p_org and wholesale)) then
    v_price := least(v_price, round(v_p.wholesale_price * coalesce(v_u.factor, 1), 4));
  end if;
  return v_price;
end $$;

create function public.save_product_units(p_org uuid, p_product uuid, p_wholesale_price numeric, p_wholesale_from numeric, p_units jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.products; v_u record;
begin
  perform private.assert_inventory_write(p_org);
  if private.my_max_discount(p_org) is not null then raise exception 'precio_solo_admin' using errcode = '42501'; end if;
  -- El mismo candado que toma una venta: nadie vende con la presentación a medio cambiar.
  select * into v_p from public.products where id = p_product and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_units) is distinct from 'array' or jsonb_array_length(p_units) > 10 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
  if exists (select 1 from jsonb_array_elements(p_units) x group by lower(btrim(x ->> 'name')) having count(*) > 1 or lower(btrim(x ->> 'name')) = lower(btrim(v_p.unit))) then
    raise exception 'presentacion_repetida' using errcode = 'P0001';
  end if;
  update public.product_units u set removed_at = now() where org_id = p_org and product_id = p_product and removed_at is null
    and not exists (select 1 from jsonb_array_elements(p_units) x where lower(btrim(x ->> 'name')) = lower(u.name));
  for v_u in select btrim(x ->> 'name') as name, (x ->> 'factor')::numeric as factor, (x ->> 'price')::numeric as price from jsonb_array_elements(p_units) x loop
    insert into public.product_units (org_id, product_id, name, factor, price) values (p_org, p_product, v_u.name, v_u.factor, v_u.price)
    on conflict (org_id, product_id, lower(name)) where removed_at is null do update set name = excluded.name, factor = excluded.factor, price = excluded.price;
  end loop;
  update public.products set wholesale_price = p_wholesale_price, wholesale_from = case when p_wholesale_price is not null then p_wholesale_from end where id = p_product;
  perform private.log(p_org, 'editar', 'presentaciones', p_product::text, jsonb_build_object('nombre', v_p.name, 'mayor', p_wholesale_price, 'desde', p_wholesale_from, 'presentaciones', p_units));
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create or replace function public.create_products(p_org uuid, p_items jsonb)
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
      insert into public.products (org_id, category_id, name, sku, barcode, unit, cost, price, min_stock, wholesale_price, wholesale_from)
      values (p_org, v_category, btrim(v_item ->> 'name'),
        nullif(btrim(v_item ->> 'sku'), ''), nullif(btrim(v_item ->> 'barcode'), ''),
        coalesce(nullif(btrim(v_item ->> 'unit'), ''), 'unidad'),
        coalesce((v_item ->> 'cost')::numeric, 0), coalesce((v_item ->> 'price')::numeric, 0),
        coalesce((v_item ->> 'min_stock')::numeric, 0),
        nullif((v_item ->> 'wholesale_price')::numeric, 0),
        case when (v_item ->> 'wholesale_price')::numeric > 0 then nullif((v_item ->> 'wholesale_from')::numeric, 0) end)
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

create or replace view public.product_list with (security_barrier = true) as
  with access as materialized (
    select org_id, private.can_see_costs(org_id) as costs from public.memberships
    where user_id = auth.uid() and private.has_app(org_id, 'inventario'))
  select p.id, p.org_id, p.category_id, p.name, p.sku, p.barcode, p.unit, case when a.costs then p.cost end as cost,
    p.price, p.min_stock, p.stock, p.needs_restock, p.archived_at, p.created_at, p.wholesale_price, p.wholesale_from,
    coalesce((select jsonb_agg(jsonb_build_object('name', u.name, 'factor', u.factor, 'price', u.price) order by u.factor, u.name)
      from public.product_units u where u.org_id = p.org_id and u.product_id = p.id and u.removed_at is null), '[]') as units
  from public.products p join access a on a.org_id = p.org_id;

-- ------------------------------------------------- Tope de descuento

create function private.within_discount(p_org uuid, p_max numeric, p_product uuid, p_unit text, p_quantity numeric, p_customer uuid, p_currency text, p_price numeric, p_discount numeric) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_list numeric;
begin
  if p_product is not null and p_currency = (select currency from public.organizations where id = p_org) then
    v_list := private.list_price(p_org, p_product, p_unit, p_quantity, p_customer);
  end if;
  -- Sin precio de lista con que comparar (línea libre, otra moneda) solo queda mirar el descuento.
  if coalesce(v_list, 0) = 0 then return p_discount <= p_max; end if;
  -- Medio céntimo de tolerancia por el redondeo.
  return p_price * (100 - p_discount) / 100 >= v_list * (100 - p_max) / 100 - 0.005;
end $$;

create or replace function private.guard_sale_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max numeric := private.my_max_discount(new.org_id); v_s public.sales;
begin
  if v_max is null then return new; end if;
  select * into v_s from public.sales where id = new.sale_id and org_id = new.org_id;
  if private.within_discount(new.org_id, v_max, new.product_id, new.unit, new.quantity, v_s.customer_id, v_s.currency, new.unit_price, new.discount) then return new; end if;
  -- El precio de una cotización emitida ya pasó por el tope o lo aprobó un administrador: se respeta, en la misma presentación.
  if v_s.quote_id is not null and exists (
    select 1 from public.quotes q join public.quote_items i on i.org_id = q.org_id and i.quote_id = q.id
    where q.id = v_s.quote_id and q.org_id = new.org_id and q.currency = v_s.currency and q.tax_included = v_s.tax_included
      and i.product_id is not distinct from new.product_id and (new.product_id is not null or i.description = new.description)
      and private.unit_factor(new.org_id, new.product_id, i.unit) = new.factor
      and new.unit_price * (100 - new.discount) >= i.unit_price * (100 - i.discount) - 0.5) then return new; end if;
  raise exception 'descuento_excedido' using errcode = 'P0001', detail = new.description;
end $$;

create or replace function private.guard_quote_sent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max numeric := private.my_max_discount(new.org_id); v_bad text;
begin
  if v_max is null then return new; end if;
  select description into v_bad from public.quote_items i where i.org_id = new.org_id and i.quote_id = new.id
    and not private.within_discount(new.org_id, v_max, i.product_id, i.unit, i.quantity, new.customer_id, new.currency, i.unit_price, i.discount) order by position limit 1;
  if v_bad is not null then raise exception 'cotizacion_sin_autorizar' using errcode = 'P0001', detail = v_bad; end if;
  return new;
end $$;
drop function private.within_discount(uuid, numeric, uuid, text, numeric, numeric);

-- ---------------------------------------------------------- Devoluciones

-- La venta original no cambia: la devolución se registra aparte y se descuenta de ella.
alter table public.sales
  add column returned_total numeric(16, 2) not null default 0,
  add column returned_tax numeric(16, 2) not null default 0,
  -- Parte devuelta que no salió en dinero: rebajó la deuda.
  add column returned_credit numeric(16, 2) not null default 0,
  add constraint sales_returned_check check (returned_total between 0 and total and returned_credit between 0 and returned_total);
alter table public.sale_items
  add column factor numeric(12, 3) not null default 1 check (factor > 0),
  add column returned_quantity numeric(14, 3) not null default 0,
  add column returned_total numeric(16, 2) not null default 0,
  add column restocked_quantity numeric(14, 3) not null default 0,
  add constraint sale_items_returned_check check (returned_quantity between 0 and quantity and restocked_quantity between 0 and returned_quantity),
  add constraint sale_items_org_id_key unique (org_id, id);
grant select (factor, returned_quantity, returned_total, restocked_quantity) on public.sale_items to authenticated;

create table public.sale_returns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  sale_id uuid not null,
  client_key uuid not null,
  number integer not null check (number > 0),
  code text not null,
  returned_on date not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  total numeric(16, 2) not null check (total >= 0),
  -- Lo que se le entregó al cliente; el resto dejó de deberlo.
  refund numeric(16, 2) not null check (refund >= 0),
  method public.payment_method,
  reference text check (char_length(reference) <= 80),
  cash_session_id uuid,
  created_by_email text,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, number),
  unique (org_id, client_key),
  foreign key (org_id, sale_id) references public.sales (org_id, id) on delete cascade,
  foreign key (org_id, cash_session_id) references public.cash_sessions (org_id, id),
  check (refund <= total and (refund = 0) = (method is null))
);
create index sale_returns_sale_idx on public.sale_returns (org_id, sale_id, number);
create index sale_returns_cash_idx on public.sale_returns (cash_session_id) where cash_session_id is not null;

create table public.sale_return_items (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  return_id uuid not null,
  sale_item_id bigint not null,
  quantity numeric(14, 3) not null check (quantity > 0),
  restocked boolean not null,
  unique (return_id, sale_item_id),
  foreign key (org_id, return_id) references public.sale_returns (org_id, id) on delete cascade,
  foreign key (org_id, sale_item_id) references public.sale_items (org_id, id) on delete cascade
);

alter table public.sale_returns enable row level security;
alter table public.sale_return_items enable row level security;
revoke all on public.sale_returns, public.sale_return_items from anon, authenticated;
grant select on public.sale_returns, public.sale_return_items to authenticated;
create policy sale_returns_select on public.sale_returns for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));
create policy sale_return_items_select on public.sale_return_items for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));

create or replace function public.register_sale(p_org uuid, p_key uuid, p_data jsonb, p_items jsonb, p_payments jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_number integer; v_code text; v_customer uuid; v_today date := private.org_today(p_org);
  v_currency text := upper(p_data ->> 'currency'); v_quote uuid := (p_data ->> 'quote_id')::uuid; v_due date := (p_data ->> 'due_on')::date;
  v_rate numeric(5, 2) := (p_data ->> 'tax_rate')::numeric; v_included boolean := (p_data ->> 'tax_included')::boolean;
  v_dec integer := case when upper(p_data ->> 'currency') = 'CLP' then 0 else 2 end;
  v_inventory boolean := private.has_app(p_org, 'inventario');
  v_sum numeric; v_sub numeric; v_tax numeric; v_paid numeric; v_item record; v_product public.products; v_factor numeric; v_delta numeric;
begin
  perform private.assert_app_write(p_org, 'ventas');
  -- De una en una por empresa: numeración sin saltos y reintentos sin duplicados.
  perform pg_advisory_xact_lock(hashtextextended('ventas:' || p_org::text, 0));
  select id into v_id from public.sales where org_id = p_org and client_key = p_key;
  if found then return v_id; end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'sin_lineas' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_payments) is distinct from 'array' or jsonb_array_length(p_payments) > 10 then
    raise exception 'pago_invalido' using errcode = 'P0001';
  end if;
  perform private.check_currency(p_org, v_currency);
  if v_quote is not null then
    if not private.has_app(p_org, 'cotizaciones') then raise exception 'app_no_contratada' using errcode = '42501'; end if;
    perform 1 from public.quotes where id = v_quote and org_id = p_org and status = 'accepted' for update;
    if not found then raise exception 'cotizacion_no_aceptada' using errcode = 'P0001'; end if;
    if exists (select 1 from public.sales where org_id = p_org and quote_id = v_quote and status = 'completed') then
      raise exception 'cotizacion_vendida' using errcode = 'P0001';
    end if;
  end if;
  v_customer := private.resolve_customer(p_org, p_data);

  -- Mismo cálculo que en Cotizaciones: se redondea cada línea y el impuesto una sola vez.
  select sum(round((x ->> 'quantity')::numeric(14, 3) * (x ->> 'unit_price')::numeric(14, 4)
    * (100 - coalesce((x ->> 'discount')::numeric(5, 2), 0)) / 100, v_dec)) into v_sum from jsonb_array_elements(p_items) x;
  if v_included then v_sub := round(v_sum / (1 + v_rate / 100), v_dec); v_tax := v_sum - v_sub;
  else v_sub := v_sum; v_tax := round(v_sum * v_rate / 100, v_dec); end if;
  if v_sub + v_tax > 999999999999 then raise exception 'importe_excesivo' using errcode = 'P0001'; end if;
  select coalesce(sum(round((x ->> 'amount')::numeric, v_dec)), 0) into v_paid from jsonb_array_elements(p_payments) x;
  if v_paid > v_sub + v_tax then raise exception 'pago_excede' using errcode = 'P0001'; end if;
  if v_paid < v_sub + v_tax then
    if not private.has_app(p_org, 'cuentas-por-cobrar') then raise exception 'credito_sin_app' using errcode = 'P0001'; end if;
    if v_customer is null then raise exception 'credito_sin_cliente' using errcode = 'P0001'; end if;
    if v_due is null or v_due < v_today then raise exception 'vencimiento_invalido' using errcode = 'P0001'; end if;
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.sales where org_id = p_org;
  v_code := 'V-' || lpad(v_number::text, greatest(6, length(v_number::text)), '0');
  insert into public.sales (org_id, client_key, number, code, customer_id, customer_data, quote_id, sold_on, currency,
    tax_name, tax_rate, tax_included, subtotal, tax, total, paid, note, created_by, created_by_email)
  values (p_org, p_key, v_number, v_code, v_customer,
    (select jsonb_build_object('name', name, 'tax_id', tax_id, 'contact', contact, 'email', email, 'phone', phone, 'address', address)
      from public.customers where id = v_customer),
    v_quote, v_today, v_currency, btrim(p_data ->> 'tax_name'), v_rate, v_included, v_sub, v_tax, v_sub + v_tax, v_paid,
    nullif(btrim(p_data ->> 'note'), ''), auth.uid(), private.my_email(p_org))
  returning id into v_id;

  for v_item in
    select n::integer as pos, (x ->> 'product_id')::uuid as product, nullif(btrim(x ->> 'sku'), '') as sku, btrim(x ->> 'description') as description,
      coalesce(nullif(btrim(x ->> 'unit'), ''), 'unidad') as unit, (x ->> 'quantity')::numeric(14, 3) as q,
      (x ->> 'unit_price')::numeric(14, 4) as p, coalesce((x ->> 'discount')::numeric(5, 2), 0) as d
    from jsonb_array_elements(p_items) with ordinality t(x, n) order by n
  loop
    v_product := null;
    v_factor := 1;
    if v_item.product is not null and v_inventory then
      select * into v_product from public.products where id = v_item.product and org_id = p_org and archived_at is null for update;
      if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
      -- La base decide cuánto contiene la presentación: la pantalla solo manda su nombre.
      v_factor := private.unit_factor(p_org, v_product.id, v_item.unit);
      if v_factor is null then raise exception 'presentacion_invalida' using errcode = 'P0001', detail = v_product.name; end if;
      v_delta := round(v_item.q * v_factor, 3);
      if v_delta <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
      if v_product.stock < v_delta then raise exception 'stock_insuficiente' using errcode = 'P0001', detail = v_product.name; end if;
      perform private.apply_movement(p_org, v_product.id, 'out', -v_delta, v_product.cost, 'Venta ' || v_code);
    end if;
    insert into public.sale_items (org_id, sale_id, position, product_id, sku, description, unit, quantity, unit_price, discount, total, unit_cost, moved_stock, factor)
    values (p_org, v_id, v_item.pos, v_product.id, v_item.sku, v_item.description, v_item.unit, v_item.q, v_item.p, v_item.d,
      round(v_item.q * v_item.p * (100 - v_item.d) / 100, v_dec), v_product.cost * v_factor, v_product.id is not null, v_factor);
  end loop;

  insert into public.sale_payments (org_id, sale_id, method, amount, reference)
  select p_org, v_id, (x ->> 'method')::public.payment_method, round((x ->> 'amount')::numeric, v_dec), nullif(btrim(x ->> 'reference'), '')
  from jsonb_array_elements(p_payments) x;

  if v_paid < v_sub + v_tax then
    insert into public.receivables (org_id, client_key, customer_id, sale_id, concept, currency, amount, issued_on, due_on, created_by_email)
    values (p_org, p_key, v_customer, v_id, 'Venta ' || v_code, v_currency, v_sub + v_tax - v_paid, v_today, v_due, private.my_email(p_org));
  end if;
  perform private.log(p_org, 'registrar', 'venta', v_id::text, jsonb_build_object('nombre', v_code, 'total', v_sub + v_tax, 'moneda', v_currency));
  return v_id;
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create or replace function public.void_sale(p_org uuid, p_sale uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.sales; v_i record;
begin
  perform private.assert_app_write(p_org, 'ventas');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ventas:' || p_org::text, 0));
  select * into v_s from public.sales where id = p_sale and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_s.status = 'voided' then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if exists (select 1 from public.sale_returns where org_id = p_org and sale_id = p_sale) then raise exception 'venta_con_devoluciones' using errcode = 'P0001'; end if;
  -- El candado de la deuda va primero: un abono simultáneo espera y ve la deuda cerrada.
  perform 1 from public.receivables where org_id = p_org and sale_id = p_sale for update;
  if exists (select 1 from public.receivables where org_id = p_org and sale_id = p_sale and paid > 0) then
    raise exception 'venta_con_abonos' using errcode = 'P0001';
  end if;
  update public.receivables set canceled_at = now(), cancel_reason = 'Venta anulada', next_contact_on = null where org_id = p_org and sale_id = p_sale;
  update public.sales set status = 'voided', voided_at = now(), voided_by_email = private.my_email(p_org), void_reason = btrim(p_reason) where id = p_sale;
  for v_i in select product_id, round(quantity * factor, 3) as quantity, round(unit_cost / factor, 4) as unit_cost from public.sale_items where sale_id = p_sale and moved_stock and product_id is not null order by position loop
    perform private.apply_movement(p_org, v_i.product_id, 'in', v_i.quantity, v_i.unit_cost, 'Anulación de ' || v_s.code);
  end loop;
  perform private.log(p_org, 'anular', 'venta', p_sale::text, jsonb_build_object('nombre', v_s.code, 'motivo', btrim(p_reason)));
end $$;

-- p_items: [{item, quantity, restock}]. Primero baja lo que el cliente debe; solo lo ya pagado sale en dinero.
create function public.register_return(p_org uuid, p_sale uuid, p_key uuid, p_items jsonb, p_method public.payment_method, p_reference text, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_s public.sales; v_r public.receivables; v_id uuid; v_number integer; v_code text; v_x record; v_i public.sale_items; v_q numeric;
  v_dec integer; v_sum numeric; v_all numeric; v_sub numeric; v_tax numeric; v_amount numeric; v_debt numeric := 0; v_refund numeric; v_received numeric;
begin
  perform private.assert_app_write(p_org, 'ventas');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ventas:' || p_org::text, 0));
  select id into v_id from public.sale_returns where org_id = p_org and client_key = p_key;
  if found then return v_id; end if;
  select * into v_s from public.sales where id = p_sale and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_s.status = 'voided' then raise exception 'venta_anulada' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then raise exception 'devolucion_vacia' using errcode = 'P0001'; end if;
  v_dec := case when v_s.currency = 'CLP' then 0 else 2 end;
  select coalesce(max(number), 0) + 1 into v_number from public.sale_returns where org_id = p_org;
  v_code := 'D-' || lpad(v_number::text, greatest(6, length(v_number::text)), '0');

  -- Lo devuelto se calcula siempre sobre el acumulado: al completar la venta suma exactamente su total.
  for v_x in select (x ->> 'item')::bigint as item, (x ->> 'quantity')::numeric(14, 3) as q, coalesce((x ->> 'restock')::boolean, false) as restock
    from jsonb_array_elements(p_items) x order by 1 loop
    select * into v_i from public.sale_items where id = v_x.item and sale_id = p_sale and org_id = p_org for update;
    if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
    if v_x.q is null or v_x.q <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
    v_q := v_i.returned_quantity + v_x.q;
    if v_q > v_i.quantity then raise exception 'devolucion_excede' using errcode = 'P0001', detail = v_i.description; end if;
    v_x.restock := v_x.restock and v_i.moved_stock and v_i.product_id is not null;
    update public.sale_items set returned_quantity = v_q,
      returned_total = case when v_q = quantity then total else round(total * v_q / quantity, v_dec) end,
      restocked_quantity = restocked_quantity + case when v_x.restock then v_x.q else 0 end where id = v_i.id;
    if v_x.restock then
      v_q := round((v_i.restocked_quantity + v_x.q) * v_i.factor, 3) - round(v_i.restocked_quantity * v_i.factor, 3);
      if v_q > 0 then perform private.apply_movement(p_org, v_i.product_id, 'in', v_q, round(v_i.unit_cost / v_i.factor, 4), 'Devolución ' || v_code || ' de ' || v_s.code); end if;
    end if;
  end loop;

  select sum(returned_total), sum(total) into v_sum, v_all from public.sale_items where org_id = p_org and sale_id = p_sale;
  if v_sum = v_all then v_sub := v_s.subtotal; v_tax := v_s.tax;
  elsif v_s.tax_included then v_sub := round(v_sum / (1 + v_s.tax_rate / 100), v_dec); v_tax := v_sum - v_sub;
  else v_sub := v_sum; v_tax := round(v_sum * v_s.tax_rate / 100, v_dec); end if;
  v_amount := v_sub + v_tax - v_s.returned_total;

  select * into v_r from public.receivables where org_id = p_org and sale_id = p_sale for update;
  if v_r.id is not null and v_r.canceled_at is null then v_debt := least(v_amount, v_r.amount - v_r.paid); end if;
  -- Nunca se entrega más de lo que el cliente pagó, por ejemplo si su deuda se dio por perdida.
  v_received := v_s.paid + coalesce(v_r.paid, 0) - (v_s.returned_total - v_s.returned_credit);
  v_refund := least(v_amount - v_debt, v_received);
  if v_refund > 0 and p_method is null then raise exception 'falta_metodo' using errcode = 'P0001'; end if;

  insert into public.sale_returns (org_id, sale_id, client_key, number, code, returned_on, reason, total, refund, method, reference, cash_session_id, created_by_email)
  values (p_org, p_sale, p_key, v_number, v_code, private.org_today(p_org), btrim(p_reason), v_amount, v_refund, case when v_refund > 0 then p_method end,
    case when v_refund > 0 then nullif(btrim(p_reference), '') end, case when v_refund > 0 and p_method = 'cash' then private.open_cash_session(p_org) end, private.my_email(p_org))
  returning id into v_id;
  begin
    insert into public.sale_return_items (org_id, return_id, sale_item_id, quantity, restocked)
    select p_org, v_id, i.id, (x ->> 'quantity')::numeric(14, 3), coalesce((x ->> 'restock')::boolean, false) and i.moved_stock and i.product_id is not null
    from jsonb_array_elements(p_items) x join public.sale_items i on i.id = (x ->> 'item')::bigint and i.org_id = p_org;
  exception when unique_violation then raise exception 'cantidad_invalida' using errcode = 'P0001';
  end;
  update public.sales set returned_total = v_sub + v_tax, returned_tax = v_tax, returned_credit = returned_credit + v_amount - v_refund where id = p_sale;

  if v_debt > 0 then
    if v_r.amount = v_debt then
      update public.receivables set canceled_at = now(), cancel_reason = 'Devolución ' || v_code, next_contact_on = null where id = v_r.id;
    else
      update public.receivables set amount = amount - v_debt, next_contact_on = case when paid = amount - v_debt then null else next_contact_on end where id = v_r.id;
    end if;
    insert into public.receivable_notes (org_id, receivable_id, note, created_by_email)
    values (p_org, v_r.id, 'Devolución ' || v_code || ': la deuda bajó ' || v_s.currency || ' ' || v_debt::text, private.my_email(p_org));
  end if;
  perform private.log(p_org, 'devolver', 'venta', p_sale::text, jsonb_build_object('nombre', v_code, 'venta', v_s.code, 'importe', v_amount, 'entregado', v_refund, 'motivo', btrim(p_reason)));
  return v_id;
end $$;

-- Si ya se devolvió dinero de una venta, quitarle un abono la dejaría debiendo lo que devolvió.
create function private.guard_payment_return() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.receivables r join public.sale_returns d on d.org_id = r.org_id and d.sale_id = r.sale_id
    where r.id = new.receivable_id and r.org_id = new.org_id and d.refund > 0) then
    raise exception 'abono_con_devolucion' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger receivable_payments_return_guard before update of voided_at on public.receivable_payments
  for each row when (old.voided_at is null and new.voided_at is not null) execute function private.guard_payment_return();

-- Los comprobantes salen por el total de la venta. Con una devolución parcial de por medio ese total ya no es el correcto.
create function private.guard_document_return() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_s public.sales;
begin
  select * into v_s from public.sales where id = new.sale_id and org_id = new.org_id;
  if v_s.returned_total = 0 then return new; end if;
  if new.type <> 3 then raise exception 'comprobante_con_devolucion' using errcode = 'P0001'; end if;
  if v_s.returned_total < v_s.total then raise exception 'nota_parcial' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger electronic_documents_return_guard before insert on public.electronic_documents
  for each row execute function private.guard_document_return();

create or replace view public.sale_list with (security_invoker = true) as
  select s.id, s.org_id, s.number, s.code, s.status, s.customer_id, s.customer_data, s.customer_data ->> 'name' as customer_name,
    s.quote_id, s.sold_on, s.currency, s.tax_name, s.tax_rate, s.tax_included, s.subtotal, s.tax, s.total, s.paid, s.total - s.paid as credit,
    s.note, s.created_by_email, s.created_at, s.voided_at, s.voided_by_email, s.void_reason, s.external_document, s.returned_total, s.returned_credit
  from public.sales s;

-- Lo devuelto se resta de la venta de origen, no del día en que se devolvió.
create or replace function public.sales_report(p_org uuid, p_from date, p_to date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select *, total - returned_total as net_total, tax - returned_tax as net_tax, total - paid - returned_credit as net_credit from public.sales where org_id = p_org and status = 'completed' and sold_on between p_from and p_to
    and private.is_member(p_org) and private.has_app(p_org, 'ventas')),
  i as (
    select s.currency, s.created_by_email, i.product_id, i.description,
      -- Las presentaciones se suman en la unidad del stock: dos cajas de 100 son 200.
      case when i.factor <> 1 then p.unit else i.unit end as unit, (i.quantity - i.returned_quantity) * i.factor as quantity,
      -- El importe sin impuesto, para compararlo con el costo.
      case when s.tax_included then (i.total - i.returned_total) / (1 + s.tax_rate / 100) else i.total - i.returned_total end as net,
      case when s.tax_included then i.total - i.returned_total else (i.total - i.returned_total) * (1 + s.tax_rate / 100) end as gross,
      -- Lo devuelto que no volvió al stock sigue siendo costo.
      i.unit_cost * (i.quantity - i.restocked_quantity) as cost
    from s join public.sale_items i on i.org_id = s.org_id and i.sale_id = s.id
      left join public.products p on p.org_id = i.org_id and p.id = i.product_id)
  select jsonb_build_object(
    'totals', coalesce((select jsonb_agg(to_jsonb(x) order by x.currency) from (
      select currency, count(*) as sales, sum(net_total) as total, sum(net_tax) as tax, sum(net_credit) as credit from s group by currency) x), '[]'),
    'days', coalesce((select jsonb_agg(to_jsonb(x) order by x.day desc, x.currency) from (
      select sold_on as day, currency, count(*) as sales, sum(net_total) as total from s group by 1, 2) x), '[]'),
    'products', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select max(description) as name, max(unit) as unit, currency, sum(quantity) as quantity, round(sum(gross), 2) as total from i
      where quantity > 0 or gross > 0 group by coalesce(product_id::text, lower(description)), currency order by sum(gross) desc limit 50) x), '[]'),
    'customers', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select customer_id, coalesce(max(customer_data ->> 'name'), 'Sin cliente') as name, currency, count(*) as sales, sum(net_total) as total from s
      group by customer_id, currency order by sum(net_total) desc limit 50) x), '[]'),
    'sellers', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select coalesce(created_by_email, 'Cuenta eliminada') as name, currency, count(*) as sales, sum(net_total) as total from s group by 1, 2) x), '[]'),
    'methods', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select method, currency, sum(amount) as total from (
        select p.method, s.currency, p.amount from s join public.sale_payments p on p.org_id = s.org_id and p.sale_id = s.id
        union all
        select r.method, s.currency, -r.refund from s join public.sale_returns r on r.org_id = s.org_id and r.sale_id = s.id where r.refund > 0) m
      group by 1, 2 having sum(amount) <> 0) x), '[]'),
    -- Solo líneas con costo conocido y en la moneda del costo.
    'margin', case when private.can_see_costs(p_org) then (select jsonb_build_object('net', round(coalesce(sum(net), 0), 2), 'cost', round(coalesce(sum(cost), 0), 2)) from i
      where cost > 0 and currency = (select currency from public.organizations where id = p_org)) end)
$$;

create or replace function private.cash_totals(p_session uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with c as (select s.*, o.currency from public.cash_sessions s join public.organizations o on o.id = s.org_id where s.id = p_session),
  x as (
    select 'sales' as k, s.currency, p.amount from public.sale_payments p join public.sales s on s.org_id = p.org_id and s.id = p.sale_id where p.cash_session_id = p_session
    union all
    select 'refunds', s.currency, p.amount from public.sales s join public.sale_payments p on p.org_id = s.org_id and p.sale_id = s.id
    where s.void_cash_session_id = p_session and p.method = 'cash'
    union all
    select 'collections', r.currency, p.amount from public.receivable_payments p join public.receivables r on r.org_id = p.org_id and r.id = p.receivable_id where p.cash_session_id = p_session
    union all
    select 'refunds', r.currency, p.amount from public.receivable_payments p join public.receivables r on r.org_id = p.org_id and r.id = p.receivable_id where p.void_cash_session_id = p_session
    union all
    select 'refunds', s.currency, d.refund from public.sale_returns d join public.sales s on s.org_id = d.org_id and s.id = d.sale_id where d.cash_session_id = p_session and d.refund > 0
    union all
    select m.type, c.currency, m.amount from public.cash_movements m cross join c where m.session_id = p_session),
  t as (select coalesce(sum(amount) filter (where k = 'sales'), 0) as sales, coalesce(sum(amount) filter (where k = 'collections'), 0) as collections,
      coalesce(sum(amount) filter (where k = 'refunds'), 0) as refunds, coalesce(sum(amount) filter (where k = 'in'), 0) as ins,
      coalesce(sum(amount) filter (where k = 'out'), 0) as outs from x join c on c.currency = x.currency)
  select jsonb_build_object('opening', c.opening, 'sales', t.sales, 'collections', t.collections, 'refunds', t.refunds, 'ins', t.ins, 'outs', t.outs,
    'expected', c.opening + t.sales + t.collections + t.ins - t.refunds - t.outs,
    'other', coalesce((select jsonb_agg(to_jsonb(y)) from (select x.currency, sum(case when k = 'refunds' then -amount else amount end) as total
      from x where x.currency <> c.currency group by x.currency) y), '[]'))
  from c cross join t
$$;

-- --------------------------------------------------------------- Compras

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  tax_id text check (char_length(tax_id) between 1 and 20),
  contact text check (char_length(contact) <= 120),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 254),
  notes text check (char_length(notes) <= 4000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create unique index suppliers_tax_idx on public.suppliers (org_id, lower(tax_id)) where tax_id is not null;
create index suppliers_list_idx on public.suppliers (org_id, name) where archived_at is null;

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  client_key uuid not null,
  number integer not null check (number > 0),
  code text not null,
  status public.sale_status not null default 'completed',
  -- Sin proveedor: compra al paso, siempre pagada.
  supplier_id uuid,
  document text check (char_length(btrim(document)) between 1 and 40),
  bought_on date not null,
  currency char(3) not null,
  -- Cero cuando el impuesto no se recupera: entonces forma parte del costo.
  tax_rate numeric(5, 2) not null check (tax_rate between 0 and 100),
  tax_included boolean not null,
  subtotal numeric(16, 2) not null,
  tax numeric(16, 2) not null,
  total numeric(16, 2) not null,
  paid numeric(16, 2) not null default 0,
  due_on date,
  note text check (char_length(note) <= 500),
  created_by_email text,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by_email text,
  void_reason text check (char_length(void_reason) between 3 and 300),
  unique (org_id, id),
  unique (org_id, number),
  unique (org_id, client_key),
  foreign key (org_id, supplier_id) references public.suppliers (org_id, id),
  check (paid between 0 and total),
  check (due_on >= bought_on),
  check ((status = 'voided') = (voided_at is not null and void_reason is not null))
);
create index purchases_list_idx on public.purchases (org_id, bought_on desc, number desc);
create index purchases_supplier_idx on public.purchases (org_id, supplier_id);
create index purchases_due_idx on public.purchases (org_id, due_on) where status = 'completed' and paid < total;

create table public.purchase_items (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  purchase_id uuid not null,
  position integer not null,
  product_id uuid not null,
  description text not null,
  unit text not null check (char_length(unit) between 1 and 20),
  factor numeric(12, 3) not null check (factor > 0),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_price numeric(14, 4) not null check (unit_price >= 0),
  total numeric(16, 2) not null,
  -- Costo por unidad del producto que dejó esta compra, y el que tenía antes.
  unit_cost numeric(14, 4) not null,
  prev_cost numeric(14, 4) not null,
  unique (purchase_id, position),
  foreign key (org_id, purchase_id) references public.purchases (org_id, id) on delete cascade,
  foreign key (org_id, product_id) references public.products (org_id, id) on delete cascade
);
create index purchase_items_product_idx on public.purchase_items (org_id, product_id);

create table public.purchase_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  client_key uuid not null,
  purchase_id uuid not null,
  method public.payment_method not null,
  amount numeric(16, 2) not null check (amount > 0),
  reference text check (char_length(reference) <= 80),
  paid_on date not null,
  -- Salida de caja que originó, si se pagó con ese efectivo.
  cash_movement_id uuid references public.cash_movements (id) on delete set null,
  created_by_email text,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by_email text,
  void_reason text check (char_length(void_reason) between 3 and 300),
  unique (org_id, client_key),
  foreign key (org_id, purchase_id) references public.purchases (org_id, id) on delete cascade
);
create index purchase_payments_idx on public.purchase_payments (org_id, purchase_id, created_at);

-- Una compra enseña los costos: la ve solo quien puede verlos.
alter table public.suppliers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.purchase_payments enable row level security;
revoke all on public.suppliers, public.purchases, public.purchase_items, public.purchase_payments from anon, authenticated;
grant select on public.suppliers, public.purchases, public.purchase_items, public.purchase_payments to authenticated;
grant insert (org_id, name, tax_id, contact, phone, email, notes),
  update (name, tax_id, contact, phone, email, notes, archived_at) on public.suppliers to authenticated;
create policy suppliers_select on public.suppliers for select to authenticated
  using (private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'));
create policy suppliers_insert on public.suppliers for insert to authenticated
  with check (private.can_write(org_id) and private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'));
create policy suppliers_update on public.suppliers for update to authenticated
  using (private.can_write(org_id) and private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'))
  with check (private.can_write(org_id) and private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'));
create policy purchases_select on public.purchases for select to authenticated
  using (private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'));
create policy purchase_items_select on public.purchase_items for select to authenticated
  using (private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'));
create policy purchase_payments_select on public.purchase_payments for select to authenticated
  using (private.can_see_costs(org_id) and private.has_app(org_id, 'inventario'));

create function private.assert_purchases_write(p_org uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_inventory_write(p_org);
  if not private.can_see_costs(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
end $$;

-- Pago de una compra ya bloqueada. Con p_from_cash deja además la salida en la caja abierta.
create function private.add_purchase_payment(p_org uuid, p_purchase uuid, p_key uuid, p_amount numeric, p_method public.payment_method, p_reference text, p_paid_on date, p_from_cash boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.purchases; v_session uuid; v_movement uuid;
begin
  select * into v_c from public.purchases where id = p_purchase and org_id = p_org;
  if p_method is null then raise exception 'falta_metodo' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
  if p_amount > v_c.total - v_c.paid then raise exception 'pago_compra_excede' using errcode = 'P0001'; end if;
  if p_paid_on is null or p_paid_on > private.org_today(p_org) or p_paid_on < v_c.bought_on then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  if p_from_cash and p_method = 'cash' then
    perform private.assert_app_write(p_org, 'ventas');
    v_session := private.open_cash_session(p_org);
    if v_session is null then raise exception 'caja_sin_abrir' using errcode = 'P0001'; end if;
    insert into public.cash_movements (org_id, session_id, client_key, type, amount, reason, created_by_email)
    values (p_org, v_session, gen_random_uuid(), 'out', p_amount,
      left('Compra ' || v_c.code || coalesce(', ' || (select name from public.suppliers where id = v_c.supplier_id), ''), 160), private.my_email(p_org))
    returning id into v_movement;
  end if;
  insert into public.purchase_payments (org_id, client_key, purchase_id, method, amount, reference, paid_on, cash_movement_id, created_by_email)
  values (p_org, p_key, p_purchase, p_method, p_amount, nullif(btrim(p_reference), ''), p_paid_on, v_movement, private.my_email(p_org));
  update public.purchases set paid = paid + p_amount where id = p_purchase;
end $$;

-- p_data: supplier_id | supplier, document, bought_on, tax_rate, tax_included, note, due_on, paid, method, reference, from_cash.
-- p_items: product_id | product {name, sku, barcode, unit, price}, unit, quantity, unit_price, new_price.
create function public.register_purchase(p_org uuid, p_key uuid, p_data jsonb, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_number integer; v_code text; v_supplier uuid := (p_data ->> 'supplier_id')::uuid; v_new jsonb := p_data -> 'supplier';
  v_currency text := (select currency from public.organizations where id = p_org); v_dec integer; v_today date := private.org_today(p_org);
  v_on date := coalesce((p_data ->> 'bought_on')::date, private.org_today(p_org)); v_due date := (p_data ->> 'due_on')::date;
  v_rate numeric(5, 2) := (p_data ->> 'tax_rate')::numeric; v_included boolean := (p_data ->> 'tax_included')::boolean;
  v_sum numeric; v_sub numeric; v_tax numeric; v_paid numeric; v_item record; v_product public.products; v_factor numeric; v_news integer; v_cost numeric;
begin
  perform private.assert_purchases_write(p_org);
  perform pg_advisory_xact_lock(hashtextextended('compras:' || p_org::text, 0));
  select id into v_id from public.purchases where org_id = p_org and client_key = p_key;
  if found then return v_id; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then raise exception 'compra_sin_lineas' using errcode = 'P0001'; end if;
  if v_on > v_today then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  v_dec := case when v_currency = 'CLP' then 0 else 2 end;

  if v_supplier is not null then
    if not exists (select 1 from public.suppliers where id = v_supplier and org_id = p_org) then raise exception 'proveedor_invalido' using errcode = 'P0001'; end if;
  elsif jsonb_typeof(v_new) = 'object' then
    begin
      insert into public.suppliers (org_id, name, tax_id, contact, phone, email)
      values (p_org, btrim(v_new ->> 'name'), nullif(btrim(v_new ->> 'tax_id'), ''), nullif(btrim(v_new ->> 'contact'), ''), nullif(btrim(v_new ->> 'phone'), ''), nullif(btrim(v_new ->> 'email'), ''))
      returning id into v_supplier;
    exception when unique_violation then raise exception 'proveedor_repetido' using errcode = 'P0001';
    end;
  end if;

  select sum(round((x ->> 'quantity')::numeric(14, 3) * (x ->> 'unit_price')::numeric(14, 4), v_dec)) into v_sum from jsonb_array_elements(p_items) x;
  if v_included then v_sub := round(v_sum / (1 + v_rate / 100), v_dec); v_tax := v_sum - v_sub;
  else v_sub := v_sum; v_tax := round(v_sum * v_rate / 100, v_dec); end if;
  if v_sub + v_tax > 999999999999 then raise exception 'importe_excesivo' using errcode = 'P0001'; end if;
  v_paid := round(coalesce((p_data ->> 'paid')::numeric, 0), v_dec);
  if v_paid < 0 or v_paid > v_sub + v_tax then raise exception 'pago_compra_excede' using errcode = 'P0001'; end if;
  if v_paid < v_sub + v_tax then
    if v_supplier is null then raise exception 'deuda_sin_proveedor' using errcode = 'P0001'; end if;
    if v_due is null or v_due < v_on then raise exception 'vencimiento_invalido' using errcode = 'P0001'; end if;
  else v_due := null; end if;

  -- Los productos que se crean aquí cuentan para el límite del plan, igual que en Productos.
  select count(*) into v_news from jsonb_array_elements(p_items) x where x ->> 'product_id' is null;
  if v_news > 0 then
    perform pg_advisory_xact_lock(hashtextextended('productos:' || p_org::text, 0));
    if (select count(*) from public.products where org_id = p_org and archived_at is null) + v_news > private.max_products(p_org) then
      raise exception 'limite_productos' using errcode = 'P0001';
    end if;
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.purchases where org_id = p_org;
  v_code := 'C-' || lpad(v_number::text, greatest(6, length(v_number::text)), '0');
  insert into public.purchases (org_id, client_key, number, code, supplier_id, document, bought_on, currency, tax_rate, tax_included, subtotal, tax, total, due_on, note, created_by_email)
  values (p_org, p_key, v_number, v_code, v_supplier, nullif(btrim(p_data ->> 'document'), ''), v_on, v_currency, v_rate, v_included, v_sub, v_tax, v_sub + v_tax, v_due,
    nullif(btrim(p_data ->> 'note'), ''), private.my_email(p_org))
  returning id into v_id;

  for v_item in
    select n::integer as pos, (x ->> 'product_id')::uuid as product, x -> 'product' as nuevo, coalesce(nullif(btrim(x ->> 'unit'), ''), 'unidad') as unit,
      (x ->> 'quantity')::numeric(14, 3) as q, (x ->> 'unit_price')::numeric(14, 4) as p, (x ->> 'new_price')::numeric(14, 4) as new_price
    from jsonb_array_elements(p_items) with ordinality t(x, n) order by n
  loop
    if v_item.product is null then
      begin
        insert into public.products (org_id, name, sku, barcode, unit, price)
        values (p_org, btrim(v_item.nuevo ->> 'name'), nullif(btrim(v_item.nuevo ->> 'sku'), ''), nullif(btrim(v_item.nuevo ->> 'barcode'), ''), v_item.unit, coalesce(v_item.new_price, 0))
        returning * into v_product;
      exception when unique_violation then raise exception 'codigo_repetido' using errcode = 'P0001';
      end;
      v_factor := 1;
    else
      select * into v_product from public.products where id = v_item.product and org_id = p_org and archived_at is null for update;
      if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
      v_factor := private.unit_factor(p_org, v_product.id, v_item.unit);
      if v_factor is null then raise exception 'presentacion_invalida' using errcode = 'P0001', detail = v_product.name; end if;
      if v_item.new_price is not null and v_item.new_price is distinct from v_product.price then
        update public.products set price = v_item.new_price where id = v_product.id;
      end if;
    end if;
    if v_item.q is null or round(v_item.q * v_factor, 3) <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
    insert into public.purchase_items (org_id, purchase_id, position, product_id, description, unit, factor, quantity, unit_price, total, unit_cost, prev_cost)
    values (p_org, v_id, v_item.pos, v_product.id, v_product.name, v_item.unit, v_factor, v_item.q, v_item.p, round(v_item.q * v_item.p, v_dec), 0, v_product.cost);
  end loop;

  -- Un producto en varias líneas, por ejemplo con unidades de regalo, queda con el costo promedio de la compra. Sin el impuesto que se recupera.
  for v_item in
    select product_id, min(position) as pos, sum(total) / (case when v_included then 1 + v_rate / 100 else 1 end) / sum(round(quantity * factor, 3)) as cost
    from public.purchase_items where purchase_id = v_id group by product_id order by 2
  loop
    v_cost := round(v_item.cost, 4);
    update public.purchase_items set unit_cost = v_cost where purchase_id = v_id and product_id = v_item.product_id;
    if v_cost > 0 then update public.products set cost = v_cost where id = v_item.product_id and cost <> v_cost; end if;
  end loop;
  for v_item in select product_id, round(quantity * factor, 3) as q, unit_cost from public.purchase_items where purchase_id = v_id order by position loop
    perform private.apply_movement(p_org, v_item.product_id, 'in', v_item.q, v_item.unit_cost, 'Compra ' || v_code);
  end loop;

  if v_paid > 0 then
    -- El pago inicial es del día de la compra; si sale de la caja, sale hoy.
    perform private.add_purchase_payment(p_org, v_id, p_key, v_paid, (p_data ->> 'method')::public.payment_method, p_data ->> 'reference', v_on, coalesce((p_data ->> 'from_cash')::boolean, false));
  end if;
  perform private.log(p_org, 'registrar', 'compra', v_id::text, jsonb_build_object('nombre', v_code, 'total', v_sub + v_tax, 'moneda', v_currency));
  return v_id;
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create function public.pay_purchase(p_org uuid, p_purchase uuid, p_key uuid, p_amount numeric, p_method public.payment_method, p_reference text, p_paid_on date, p_from_cash boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.purchases; v_amount numeric;
begin
  perform private.assert_purchases_write(p_org);
  select * into v_c from public.purchases where id = p_purchase and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if exists (select 1 from public.purchase_payments where org_id = p_org and client_key = p_key) then return; end if;
  if v_c.status = 'voided' then raise exception 'compra_anulada' using errcode = 'P0001'; end if;
  v_amount := round(p_amount, case when v_c.currency = 'CLP' then 0 else 2 end);
  perform private.add_purchase_payment(p_org, p_purchase, p_key, v_amount, p_method, p_reference, p_paid_on, coalesce(p_from_cash, false));
  perform private.log(p_org, 'pagar', 'compra', p_purchase::text, jsonb_build_object('nombre', v_c.code, 'importe', v_amount));
end $$;

-- Si el efectivo salió de la caja que sigue abierta, vuelve a ella. De una caja ya cerrada no se toca nada.
create function private.void_payment_row(p_org uuid, p_payment uuid, p_reason text, p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_p public.purchase_payments; v_session uuid;
begin
  update public.purchase_payments set voided_at = now(), voided_by_email = private.my_email(p_org), void_reason = btrim(p_reason)
  where id = p_payment and org_id = p_org and voided_at is null returning * into v_p;
  if not found then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.purchases set paid = paid - v_p.amount where id = v_p.purchase_id;
  if v_p.cash_movement_id is not null then
    v_session := private.open_cash_session(p_org);
    if v_session = (select session_id from public.cash_movements where id = v_p.cash_movement_id) then
      insert into public.cash_movements (org_id, session_id, client_key, type, amount, reason, created_by_email)
      values (p_org, v_session, gen_random_uuid(), 'in', v_p.amount, 'Pago anulado de ' || p_code, private.my_email(p_org));
    end if;
  end if;
end $$;

create function public.void_purchase_payment(p_org uuid, p_payment uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.purchases;
begin
  perform private.assert_purchases_write(p_org);
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  select c.* into v_c from public.purchases c join public.purchase_payments p on p.org_id = c.org_id and p.purchase_id = c.id
  where p.id = p_payment and p.org_id = p_org for update of c;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  -- Lo que vuelve a deberse necesita a quién.
  if v_c.supplier_id is null then raise exception 'deuda_sin_proveedor' using errcode = 'P0001'; end if;
  perform private.void_payment_row(p_org, p_payment, p_reason, v_c.code);
  update public.purchases set due_on = coalesce(due_on, greatest(bought_on, private.org_today(p_org))) where id = v_c.id;
  perform private.log(p_org, 'anular_pago', 'compra', v_c.id::text, jsonb_build_object('nombre', v_c.code, 'motivo', btrim(p_reason)));
end $$;

create function public.void_purchase(p_org uuid, p_purchase uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.purchases; v_i record;
begin
  perform private.assert_purchases_write(p_org);
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('compras:' || p_org::text, 0));
  select * into v_c from public.purchases where id = p_purchase and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_c.status = 'voided' then raise exception 'compra_anulada' using errcode = 'P0001'; end if;
  for v_i in select product_id, sum(round(quantity * factor, 3)) as q, max(unit_cost) as cost, max(prev_cost) as prev, min(position) as pos
    from public.purchase_items where purchase_id = p_purchase group by product_id order by 5 loop
    if (select stock from public.products where id = v_i.product_id and org_id = p_org for update) < v_i.q then
      raise exception 'compra_ya_vendida' using errcode = 'P0001', detail = (select name from public.products where id = v_i.product_id);
    end if;
    perform private.apply_movement(p_org, v_i.product_id, 'out', -v_i.q, v_i.cost, 'Anulación de ' || v_c.code);
    -- El costo vuelve al de antes solo si nadie lo cambió después.
    if v_i.cost > 0 then update public.products set cost = v_i.prev where id = v_i.product_id and cost = v_i.cost and cost <> v_i.prev; end if;
  end loop;
  for v_i in select id from public.purchase_payments where org_id = p_org and purchase_id = p_purchase and voided_at is null order by created_at loop
    perform private.void_payment_row(p_org, v_i.id, 'Compra anulada', v_c.code);
  end loop;
  update public.purchases set status = 'voided', voided_at = now(), voided_by_email = private.my_email(p_org), void_reason = btrim(p_reason) where id = p_purchase;
  perform private.log(p_org, 'anular', 'compra', p_purchase::text, jsonb_build_object('nombre', v_c.code, 'motivo', btrim(p_reason)));
end $$;

create view public.purchase_list with (security_invoker = true) as
  select c.id, c.org_id, c.number, c.code, c.status, c.supplier_id, s.name as supplier_name, c.document, c.bought_on, c.currency, c.tax_rate, c.tax_included,
    c.subtotal, c.tax, c.total, c.paid, c.total - c.paid as balance, c.due_on, c.note, c.created_by_email, c.created_at, c.voided_at, c.voided_by_email, c.void_reason,
    c.status = 'completed' and c.paid < c.total as pending,
    c.status = 'completed' and c.paid < c.total and c.due_on < private.today_in(o.country) as overdue
  from public.purchases c
  join public.organizations o on o.id = c.org_id
  left join public.suppliers s on s.org_id = c.org_id and s.id = c.supplier_id;
revoke all on public.purchase_list from anon, authenticated;
grant select on public.purchase_list to authenticated;

-- SECURITY INVOKER: se aplica el RLS de quien consulta.
create function public.purchases_summary(p_org uuid, p_supplier uuid default null)
returns table (purchases bigint, pending numeric, overdue numeric)
language sql stable security invoker set search_path = '' as $$
  select count(*), coalesce(sum(balance) filter (where pending), 0), coalesce(sum(balance) filter (where overdue), 0)
  from public.purchase_list where org_id = p_org and (p_supplier is null or supplier_id = p_supplier)
$$;

revoke execute on function
  private.guard_customer_wholesale(), private.guard_product_unit(), private.unit_factor(uuid, uuid, text), private.list_price(uuid, uuid, text, numeric, uuid),
  private.within_discount(uuid, numeric, uuid, text, numeric, uuid, text, numeric, numeric), private.guard_payment_return(), private.guard_document_return(),
  private.assert_purchases_write(uuid), private.add_purchase_payment(uuid, uuid, uuid, numeric, public.payment_method, text, date, boolean), private.void_payment_row(uuid, uuid, text, text),
  public.save_product_units(uuid, uuid, numeric, numeric, jsonb), public.register_return(uuid, uuid, uuid, jsonb, public.payment_method, text, text),
  public.register_purchase(uuid, uuid, jsonb, jsonb), public.pay_purchase(uuid, uuid, uuid, numeric, public.payment_method, text, date, boolean),
  public.void_purchase_payment(uuid, uuid, text), public.void_purchase(uuid, uuid, text), public.purchases_summary(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.save_product_units(uuid, uuid, numeric, numeric, jsonb), public.register_return(uuid, uuid, uuid, jsonb, public.payment_method, text, text),
  public.register_purchase(uuid, uuid, jsonb, jsonb), public.pay_purchase(uuid, uuid, uuid, numeric, public.payment_method, text, date, boolean),
  public.void_purchase_payment(uuid, uuid, text), public.void_purchase(uuid, uuid, text), public.purchases_summary(uuid, uuid)
to authenticated;
