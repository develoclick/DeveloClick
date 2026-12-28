-- Mostrador: caja, abono a toda la cuenta del cliente y permisos del empleado.
-- Solo añade. La versión anterior de la web sigue funcionando con esto aplicado;
-- lo que cierra el acceso directo a los costos va en la migración siguiente.

-- ------------------------------------------------- Permisos del empleado

alter table public.organizations
  add column employee_sees_costs boolean not null default false,
  -- Nulo: sin tope.
  add column employee_max_discount numeric(5, 2) default 10 check (employee_max_discount between 0 and 100);
grant update (employee_sees_costs, employee_max_discount) on public.organizations to authenticated;

create function private.can_see_costs(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage(p_org) or (private.is_member(p_org)
    and coalesce((select employee_sees_costs from public.organizations where id = p_org), false))
$$;

-- Tope que rige para quien llama. Nulo si no tiene: dueño, administrador o empresa sin tope.
create function private.my_max_discount(p_org uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select case when private.role_in(p_org) = 'employee' then (select employee_max_discount from public.organizations where id = p_org) end
$$;
revoke execute on function private.can_see_costs(uuid), private.my_max_discount(uuid) from public, anon;
grant execute on function private.can_see_costs(uuid) to authenticated;

-- El empleado no cambia un costo que no puede ver, ni baja el precio de lista para saltarse el tope.
create function private.guard_product_role() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.cost is distinct from old.cost and not private.can_see_costs(new.org_id) then
    raise exception 'costo_solo_admin' using errcode = '42501';
  end if;
  if new.price is distinct from old.price and private.my_max_discount(new.org_id) is not null then
    raise exception 'precio_solo_admin' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger products_role_guard before update of cost, price on public.products
  for each row execute function private.guard_product_role();

-- El tope mira lo que se cobra, no solo la casilla de descuento: bajar el precio a mano cuenta igual.
create function private.within_discount(p_org uuid, p_max numeric, p_product uuid, p_currency text, p_price numeric, p_discount numeric) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_list numeric;
begin
  if p_product is not null and p_currency = (select currency from public.organizations where id = p_org) then
    select price into v_list from public.products where id = p_product and org_id = p_org;
  end if;
  -- Sin precio de lista con que comparar (línea libre, otra moneda) solo queda mirar el descuento.
  if coalesce(v_list, 0) = 0 then return p_discount <= p_max; end if;
  -- Medio céntimo de tolerancia por el redondeo.
  return p_price * (100 - p_discount) / 100 >= v_list * (100 - p_max) / 100 - 0.005;
end $$;

create function private.guard_sale_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max numeric := private.my_max_discount(new.org_id); v_s public.sales;
begin
  if v_max is null then return new; end if;
  select * into v_s from public.sales where id = new.sale_id and org_id = new.org_id;
  if private.within_discount(new.org_id, v_max, new.product_id, v_s.currency, new.unit_price, new.discount) then return new; end if;
  -- El precio de una cotización emitida ya pasó por el tope o lo aprobó un administrador: se respeta.
  if v_s.quote_id is not null and exists (
    select 1 from public.quotes q join public.quote_items i on i.org_id = q.org_id and i.quote_id = q.id
    where q.id = v_s.quote_id and q.org_id = new.org_id and q.currency = v_s.currency and q.tax_included = v_s.tax_included
      and i.product_id is not distinct from new.product_id and (new.product_id is not null or i.description = new.description)
      and new.unit_price * (100 - new.discount) >= i.unit_price * (100 - i.discount) - 0.5) then return new; end if;
  raise exception 'descuento_excedido' using errcode = 'P0001', detail = new.description;
end $$;
create trigger sale_items_guard before insert on public.sale_items
  for each row execute function private.guard_sale_item();

-- El empleado puede dejar el borrador con otro precio; emitirlo le toca a un administrador.
create function private.guard_quote_sent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max numeric := private.my_max_discount(new.org_id); v_bad text;
begin
  if v_max is null then return new; end if;
  select description into v_bad from public.quote_items i where i.org_id = new.org_id and i.quote_id = new.id
    and not private.within_discount(new.org_id, v_max, i.product_id, new.currency, i.unit_price, i.discount) order by position limit 1;
  if v_bad is not null then raise exception 'cotizacion_sin_autorizar' using errcode = 'P0001', detail = v_bad; end if;
  return new;
end $$;
create trigger quotes_sent_guard before update of status on public.quotes
  for each row when (old.status = 'draft' and new.status = 'sent') execute function private.guard_quote_sent();

-- ------------------------------------------------- Lectura sin costos

-- Estas vistas corren con los permisos de su dueño: por eso filtran ellas mismas a quién pertenece cada fila.
-- «access» se calcula una vez por empresa de la persona, no una vez por producto.
create view public.product_list with (security_barrier = true) as
  with access as materialized (
    select org_id, private.can_see_costs(org_id) as costs from public.memberships
    where user_id = auth.uid() and private.has_app(org_id, 'inventario'))
  select p.id, p.org_id, p.category_id, p.name, p.sku, p.barcode, p.unit, case when a.costs then p.cost end as cost,
    p.price, p.min_stock, p.stock, p.needs_restock, p.archived_at, p.created_at
  from public.products p join access a on a.org_id = p.org_id;
revoke all on public.product_list from anon, authenticated;
grant select on public.product_list to authenticated;

create or replace view public.movement_log with (security_barrier = true, security_invoker = false) as
  with access as materialized (
    select org_id, private.can_see_costs(org_id) as costs from public.memberships
    where user_id = auth.uid() and private.has_app(org_id, 'inventario'))
  select m.id, m.org_id, m.product_id, p.name as product_name, p.sku as product_sku, p.unit as product_unit,
    m.type, m.quantity, m.stock_after,
    (case when a.costs then m.unit_cost end)::numeric(14, 4) as unit_cost, m.note, m.created_by_email, m.created_at
  from public.stock_movements m
  join access a on a.org_id = m.org_id
  join public.products p on p.org_id = m.org_id and p.id = m.product_id;

create or replace function public.inventory_summary(p_org uuid)
returns table (products bigint, restock bigint, stock_cost numeric, stock_price numeric)
language sql stable security definer set search_path = '' as $$
  select count(*), count(*) filter (where needs_restock),
    case when private.can_see_costs(p_org) then coalesce(sum(stock * cost), 0) end, coalesce(sum(stock * price), 0)
  from public.products
  where org_id = p_org and archived_at is null and private.is_member(p_org) and private.has_app(p_org, 'inventario')
$$;

-- Igual que antes, salvo que la ganancia llega nula a quien no puede ver costos.
create or replace function public.sales_report(p_org uuid, p_from date, p_to date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select * from public.sales where org_id = p_org and status = 'completed' and sold_on between p_from and p_to
    and private.is_member(p_org) and private.has_app(p_org, 'ventas')),
  i as (
    select s.currency, s.created_by_email, i.product_id, i.description, i.unit, i.quantity,
      -- El importe sin impuesto, para compararlo con el costo.
      case when s.tax_included then i.total / (1 + s.tax_rate / 100) else i.total end as net,
      case when s.tax_included then i.total else i.total * (1 + s.tax_rate / 100) end as gross, i.unit_cost * i.quantity as cost
    from s join public.sale_items i on i.org_id = s.org_id and i.sale_id = s.id)
  select jsonb_build_object(
    'totals', coalesce((select jsonb_agg(to_jsonb(x) order by x.currency) from (
      select currency, count(*) as sales, sum(total) as total, sum(tax) as tax, sum(total - paid) as credit from s group by currency) x), '[]'),
    'days', coalesce((select jsonb_agg(to_jsonb(x) order by x.day desc, x.currency) from (
      select sold_on as day, currency, count(*) as sales, sum(total) as total from s group by 1, 2) x), '[]'),
    'products', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select max(description) as name, max(unit) as unit, currency, sum(quantity) as quantity, round(sum(gross), 2) as total from i
      group by coalesce(product_id::text, lower(description)), currency order by sum(gross) desc limit 50) x), '[]'),
    'customers', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select customer_id, coalesce(max(customer_data ->> 'name'), 'Sin cliente') as name, currency, count(*) as sales, sum(total) as total from s
      group by customer_id, currency order by sum(total) desc limit 50) x), '[]'),
    'sellers', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select coalesce(created_by_email, 'Cuenta eliminada') as name, currency, count(*) as sales, sum(total) as total from s group by 1, 2) x), '[]'),
    'methods', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc) from (
      select p.method, s.currency, sum(p.amount) as total from s join public.sale_payments p on p.org_id = s.org_id and p.sale_id = s.id group by 1, 2) x), '[]'),
    -- Solo líneas con costo conocido y en la moneda del costo.
    'margin', case when private.can_see_costs(p_org) then (select jsonb_build_object('net', round(coalesce(sum(net), 0), 2), 'cost', round(coalesce(sum(cost), 0), 2)) from i
      where cost > 0 and currency = (select currency from public.organizations where id = p_org)) end)
$$;

-- ---------------------------------------------------------------- Caja

-- Una caja abierta por empresa. Cada cobro en efectivo queda unido a la caja
-- abierta en ese momento: así un cobro simultáneo al cierre no se pierde ni cuenta dos veces.
create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  opening numeric(16, 2) not null check (opening >= 0),
  opened_by_email text,
  opened_at timestamptz not null default now(),
  -- Al cerrar se guarda lo que debía haber y lo que se contó.
  expected numeric(16, 2),
  counted numeric(16, 2) check (counted >= 0),
  note text check (char_length(note) <= 300),
  closed_by_email text,
  closed_at timestamptz,
  unique (org_id, id),
  check ((closed_at is null) = (counted is null) and (closed_at is null) = (expected is null))
);
create unique index cash_sessions_open_idx on public.cash_sessions (org_id) where closed_at is null;
create index cash_sessions_list_idx on public.cash_sessions (org_id, opened_at desc);

create table public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  session_id uuid not null,
  client_key uuid not null,
  type text not null check (type in ('in', 'out')),
  amount numeric(16, 2) not null check (amount > 0),
  reason text not null check (char_length(btrim(reason)) between 3 and 160),
  created_by_email text,
  created_at timestamptz not null default now(),
  unique (org_id, client_key),
  foreign key (org_id, session_id) references public.cash_sessions (org_id, id) on delete cascade
);
create index cash_movements_idx on public.cash_movements (org_id, session_id, created_at);

-- Sin acceso directo: se leen con cash_status y cash_history, que ocultan al empleado cuánto debería haber.
alter table public.cash_sessions enable row level security;
alter table public.cash_movements enable row level security;
revoke all on public.cash_sessions, public.cash_movements from anon, authenticated;

alter table public.sale_payments add column cash_session_id uuid,
  add foreign key (org_id, cash_session_id) references public.cash_sessions (org_id, id);
alter table public.sales add column void_cash_session_id uuid,
  add foreign key (org_id, void_cash_session_id) references public.cash_sessions (org_id, id);
alter table public.receivable_payments add column cash_session_id uuid, add column void_cash_session_id uuid,
  -- Une los abonos que salieron de un solo pago del cliente.
  add column batch_key uuid,
  add foreign key (org_id, cash_session_id) references public.cash_sessions (org_id, id),
  add foreign key (org_id, void_cash_session_id) references public.cash_sessions (org_id, id);
create index sale_payments_cash_idx on public.sale_payments (cash_session_id) where cash_session_id is not null;
create index sales_void_cash_idx on public.sales (void_cash_session_id) where void_cash_session_id is not null;
create index receivable_payments_cash_idx on public.receivable_payments (cash_session_id) where cash_session_id is not null;
create index receivable_payments_void_cash_idx on public.receivable_payments (void_cash_session_id) where void_cash_session_id is not null;
create index receivable_payments_batch_idx on public.receivable_payments (org_id, batch_key) where batch_key is not null;

-- El candado compartido hace esperar al cierre, y al cobro si el cierre va primero.
create function private.open_cash_session(p_org uuid) returns uuid
language sql volatile security definer set search_path = '' as $$
  select id from public.cash_sessions where org_id = p_org and closed_at is null for share
$$;

create function private.link_cash() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'sale_payments' then
    new.cash_session_id := private.open_cash_session(new.org_id);
  elsif tg_table_name = 'sales' then
    if exists (select 1 from public.sale_payments where org_id = new.org_id and sale_id = new.id and method = 'cash') then
      new.void_cash_session_id := private.open_cash_session(new.org_id);
    end if;
  elsif tg_op = 'INSERT' then
    -- Un abono de otro día que se anota hoy no entró hoy a la caja.
    if new.paid_on = private.org_today(new.org_id) then new.cash_session_id := private.open_cash_session(new.org_id); end if;
  elsif old.cash_session_id is not null then
    new.void_cash_session_id := private.open_cash_session(new.org_id);
  end if;
  return new;
end $$;
create trigger sale_payments_cash before insert on public.sale_payments
  for each row when (new.method = 'cash') execute function private.link_cash();
create trigger sales_void_cash before update of status on public.sales
  for each row when (old.status = 'completed' and new.status = 'voided') execute function private.link_cash();
create trigger receivable_payments_cash before insert on public.receivable_payments
  for each row when (new.method = 'cash') execute function private.link_cash();
create trigger receivable_payments_void_cash before update of voided_at on public.receivable_payments
  for each row when (old.voided_at is null and new.voided_at is not null and new.method = 'cash') execute function private.link_cash();

-- Efectivo de una caja, en la moneda de la empresa. Lo cobrado en otra moneda va aparte: no se suma.
create function private.cash_totals(p_session uuid) returns jsonb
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

create function public.open_cash(p_org uuid, p_amount numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_app_write(p_org, 'ventas');
  if p_amount is null or p_amount < 0 then raise exception 'importe_invalido' using errcode = 'P0001'; end if;
  begin
    insert into public.cash_sessions (org_id, opening, opened_by_email) values (p_org, round(p_amount, 2), private.my_email(p_org)) returning id into v_id;
  exception when unique_violation then
    raise exception 'caja_ya_abierta' using errcode = 'P0001';
  end;
  perform private.log(p_org, 'abrir', 'caja', v_id::text, jsonb_build_object('importe', round(p_amount, 2)));
  return v_id;
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create function public.add_cash_movement(p_org uuid, p_key uuid, p_type text, p_amount numeric, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_session uuid;
begin
  perform private.assert_app_write(p_org, 'ventas');
  if p_type is null or p_type not in ('in', 'out') or p_amount is null or round(p_amount, 2) <= 0 then raise exception 'importe_invalido' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 160 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  if exists (select 1 from public.cash_movements where org_id = p_org and client_key = p_key) then return; end if;
  v_session := private.open_cash_session(p_org);
  if v_session is null then raise exception 'caja_cerrada' using errcode = 'P0001'; end if;
  insert into public.cash_movements (org_id, session_id, client_key, type, amount, reason, created_by_email)
  values (p_org, v_session, p_key, p_type, round(p_amount, 2), btrim(p_reason), private.my_email(p_org))
  on conflict (org_id, client_key) do nothing;
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create function public.close_cash(p_org uuid, p_session uuid, p_counted numeric, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_s public.cash_sessions; v_expected numeric;
begin
  perform private.assert_app_write(p_org, 'ventas');
  if p_counted is null or p_counted < 0 then raise exception 'importe_invalido' using errcode = 'P0001'; end if;
  select * into v_s from public.cash_sessions where id = p_session and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_s.closed_at is not null then raise exception 'caja_cerrada' using errcode = 'P0001'; end if;
  v_expected := (private.cash_totals(p_session) ->> 'expected')::numeric;
  update public.cash_sessions set expected = v_expected, counted = round(p_counted, 2), note = nullif(btrim(p_note), ''),
    closed_at = now(), closed_by_email = private.my_email(p_org) where id = p_session;
  perform private.log(p_org, 'cerrar', 'caja', p_session::text, jsonb_build_object('esperado', v_expected, 'contado', round(p_counted, 2)));
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

-- Caja abierta ahora. El empleado ve sus movimientos y cuenta sin saber cuánto debería haber.
create function public.cash_status(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_s public.cash_sessions;
begin
  if not private.is_member(p_org) or not private.has_app(p_org, 'ventas') then return null; end if;
  select * into v_s from public.cash_sessions where org_id = p_org and closed_at is null;
  return jsonb_build_object(
    'session', case when v_s.id is not null then jsonb_build_object('id', v_s.id, 'opening', v_s.opening, 'opened_at', v_s.opened_at, 'opened_by_email', v_s.opened_by_email,
      'totals', case when private.can_manage(p_org) then private.cash_totals(v_s.id) end,
      'movements', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'amount', amount, 'reason', reason, 'created_by_email', created_by_email, 'created_at', created_at) order by created_at desc)
        from public.cash_movements where org_id = p_org and session_id = v_s.id), '[]')) end,
    'last_counted', (select counted from public.cash_sessions where org_id = p_org and closed_at is not null order by closed_at desc limit 1));
end $$;

create function public.cash_history(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_manage(p_org) or not private.has_app(p_org, 'ventas') then return '[]'; end if;
  return coalesce((select jsonb_agg(private.cash_totals(h.id) || jsonb_build_object('id', h.id, 'opened_at', h.opened_at, 'opened_by_email', h.opened_by_email,
      'closed_at', h.closed_at, 'closed_by_email', h.closed_by_email, 'expected', h.expected, 'counted', h.counted, 'note', h.note) order by h.closed_at desc)
    from (select * from public.cash_sessions where org_id = p_org and closed_at is not null order by closed_at desc limit 60) h), '[]');
end $$;

-- ------------------------------------------ Abono a toda la cuenta

-- El cliente deja un importe y se reparte: primero lo que vence antes. Todo o nada.
create function public.record_customer_payment(
  p_org uuid, p_customer uuid, p_key uuid, p_currency text, p_amount numeric, p_method public.payment_method, p_reference text, p_paid_on date)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_r record; v_left numeric; v_part numeric; v_n integer := 0; v_name text;
begin
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  perform pg_advisory_xact_lock(hashtextextended('abonos:' || p_org::text || p_customer::text, 0));
  select count(*) into v_n from public.receivable_payments where org_id = p_org and batch_key = p_key;
  if v_n > 0 then return v_n; end if;
  select name into v_name from public.customers where id = p_customer and org_id = p_org;
  if not found then raise exception 'cliente_invalido' using errcode = 'P0001'; end if;
  v_left := round(p_amount, case when p_currency = 'CLP' then 0 else 2 end);
  if v_left is null or v_left <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
  if p_paid_on is null or p_paid_on > private.org_today(p_org) then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  for v_r in select * from public.receivables where org_id = p_org and customer_id = p_customer and currency = p_currency
      and canceled_at is null and paid < amount order by due_on, id for update loop
    exit when v_left = 0;
    if p_paid_on < v_r.issued_on then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
    v_part := least(v_left, v_r.amount - v_r.paid);
    insert into public.receivable_payments (org_id, client_key, batch_key, receivable_id, method, amount, reference, paid_on, created_by_email)
    values (p_org, gen_random_uuid(), p_key, v_r.id, p_method, v_part, nullif(btrim(p_reference), ''), p_paid_on, private.my_email(p_org));
    update public.receivables set paid = paid + v_part,
      next_contact_on = case when paid + v_part = amount then null else next_contact_on end where id = v_r.id;
    v_left := v_left - v_part;
    v_n := v_n + 1;
  end loop;
  if v_left > 0 then raise exception 'abono_excede' using errcode = 'P0001'; end if;
  perform private.log(p_org, 'abonar', 'cuenta', p_customer::text, jsonb_build_object('nombre', v_name, 'importe', p_amount, 'moneda', p_currency, 'deudas', v_n));
  return v_n;
end $$;

revoke execute on function
  private.guard_product_role(), private.within_discount(uuid, numeric, uuid, text, numeric, numeric), private.guard_sale_item(), private.guard_quote_sent(), private.open_cash_session(uuid), private.link_cash(), private.cash_totals(uuid),
  public.open_cash(uuid, numeric), public.add_cash_movement(uuid, uuid, text, numeric, text), public.close_cash(uuid, uuid, numeric, text),
  public.cash_status(uuid), public.cash_history(uuid),
  public.record_customer_payment(uuid, uuid, uuid, text, numeric, public.payment_method, text, date)
from public, anon;
grant execute on function
  public.open_cash(uuid, numeric), public.add_cash_movement(uuid, uuid, text, numeric, text), public.close_cash(uuid, uuid, numeric, text),
  public.cash_status(uuid), public.cash_history(uuid),
  public.record_customer_payment(uuid, uuid, uuid, text, numeric, public.payment_method, text, date)
to authenticated;
