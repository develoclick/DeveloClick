-- Clientes y ventas, y Cuentas por cobrar.
-- Principio: una venta no se edita. Se anula con motivo y se registra otra.
-- Venta, salida de stock y deuda nacen en la misma transacción: todo o nada.
-- Pagos y abonos tampoco se borran: se anulan y queda el rastro.

create type public.sale_status as enum ('completed', 'voided');
create type public.payment_method as enum ('cash', 'card', 'transfer', 'wallet', 'other');

-- ------------------------------------------------ Clientes compartidos

alter table public.customers add column notes text check (char_length(notes) <= 4000);
grant insert (notes), update (notes) on public.customers to authenticated;

alter policy customers_select on public.customers
  using (private.is_member(org_id) and (private.has_app(org_id, 'cotizaciones') or private.has_app(org_id, 'ventas') or private.has_app(org_id, 'cuentas-por-cobrar')));
alter policy customers_insert on public.customers
  with check (private.can_write(org_id) and (private.has_app(org_id, 'cotizaciones') or private.has_app(org_id, 'ventas') or private.has_app(org_id, 'cuentas-por-cobrar')));
alter policy customers_update on public.customers
  using (private.can_write(org_id) and (private.has_app(org_id, 'cotizaciones') or private.has_app(org_id, 'ventas') or private.has_app(org_id, 'cuentas-por-cobrar')))
  with check (private.can_write(org_id) and (private.has_app(org_id, 'cotizaciones') or private.has_app(org_id, 'ventas') or private.has_app(org_id, 'cuentas-por-cobrar')));

-- ---------------------------------------------------------------- Ventas

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  -- La genera el formulario: repetir el envío devuelve la misma venta.
  client_key uuid not null,
  number integer not null check (number > 0),
  code text not null,
  status public.sale_status not null default 'completed',
  -- Sin cliente: venta al paso.
  customer_id uuid,
  customer_data jsonb,
  quote_id uuid,
  sold_on date not null,
  currency char(3) not null,
  tax_name text not null check (char_length(btrim(tax_name)) between 1 and 20),
  tax_rate numeric(5, 2) not null check (tax_rate between 0 and 100),
  tax_included boolean not null,
  subtotal numeric(16, 2) not null,
  tax numeric(16, 2) not null,
  total numeric(16, 2) not null,
  -- Lo recibido al vender. Los abonos posteriores viven en la deuda.
  paid numeric(16, 2) not null,
  note text check (char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_by_email text,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by_email text,
  void_reason text check (char_length(void_reason) between 3 and 300),
  unique (org_id, id),
  unique (org_id, number),
  unique (org_id, client_key),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  foreign key (org_id, quote_id) references public.quotes (org_id, id),
  check (paid between 0 and total),
  check ((status = 'voided') = (voided_at is not null and void_reason is not null))
);
create index sales_list_idx on public.sales (org_id, sold_on desc, number desc);
create index sales_customer_idx on public.sales (org_id, customer_id);
-- Una cotización se vende una sola vez, salvo que la venta se anule.
create unique index sales_quote_idx on public.sales (org_id, quote_id) where quote_id is not null and status = 'completed';

create table public.sale_items (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  sale_id uuid not null,
  position integer not null,
  product_id uuid,
  sku text check (char_length(sku) <= 60),
  description text not null check (char_length(btrim(description)) between 1 and 300),
  unit text not null check (char_length(unit) between 1 and 20),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_price numeric(14, 4) not null check (unit_price >= 0),
  discount numeric(5, 2) not null default 0 check (discount between 0 and 100),
  total numeric(16, 2) not null,
  -- Costo del momento: si mañana cambia, el margen de hoy no.
  unit_cost numeric(14, 4),
  moved_stock boolean not null default false,
  unique (sale_id, position),
  foreign key (org_id, sale_id) references public.sales (org_id, id) on delete cascade,
  foreign key (org_id, product_id) references public.products (org_id, id) on delete set null (product_id)
);
create index sale_items_product_idx on public.sale_items (org_id, product_id);

create table public.sale_payments (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  sale_id uuid not null,
  method public.payment_method not null,
  amount numeric(16, 2) not null check (amount > 0),
  reference text check (char_length(reference) <= 80),
  foreign key (org_id, sale_id) references public.sales (org_id, id) on delete cascade
);
create index sale_payments_sale_idx on public.sale_payments (org_id, sale_id);

-- ---------------------------------------------------- Cuentas por cobrar

create table public.receivables (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  client_key uuid not null,
  customer_id uuid not null,
  sale_id uuid,
  concept text not null check (char_length(btrim(concept)) between 1 and 160),
  currency char(3) not null,
  amount numeric(16, 2) not null check (amount > 0),
  paid numeric(16, 2) not null default 0,
  issued_on date not null,
  due_on date not null,
  next_contact_on date,
  canceled_at timestamptz,
  cancel_reason text check (char_length(cancel_reason) between 3 and 300),
  created_by_email text,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, client_key),
  unique (org_id, sale_id),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  foreign key (org_id, sale_id) references public.sales (org_id, id),
  check (paid between 0 and amount),
  check (due_on >= issued_on)
);
create index receivables_open_idx on public.receivables (org_id, due_on) where canceled_at is null and paid < amount;
create index receivables_customer_idx on public.receivables (org_id, customer_id);

create table public.receivable_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  client_key uuid not null,
  receivable_id uuid not null,
  method public.payment_method not null,
  amount numeric(16, 2) not null check (amount > 0),
  reference text check (char_length(reference) <= 80),
  paid_on date not null,
  created_by_email text,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by_email text,
  void_reason text check (char_length(void_reason) between 3 and 300),
  unique (org_id, client_key),
  foreign key (org_id, receivable_id) references public.receivables (org_id, id) on delete cascade
);
create index receivable_payments_idx on public.receivable_payments (org_id, receivable_id, created_at);

-- Qué se habló con el cliente y qué prometió.
create table public.receivable_notes (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  receivable_id uuid not null,
  note text not null check (char_length(btrim(note)) between 1 and 500),
  next_contact_on date,
  -- Si se acordó otra fecha de pago, queda la anterior y la nueva.
  old_due_on date,
  new_due_on date,
  created_by_email text,
  created_at timestamptz not null default now(),
  foreign key (org_id, receivable_id) references public.receivables (org_id, id) on delete cascade
);
create index receivable_notes_idx on public.receivable_notes (org_id, receivable_id, id desc);

-- ---------------------------------------------------------------- RLS

alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_payments enable row level security;
alter table public.receivables enable row level security;
alter table public.receivable_payments enable row level security;
alter table public.receivable_notes enable row level security;
revoke all on public.sales, public.sale_items, public.sale_payments, public.receivables,
  public.receivable_payments, public.receivable_notes from anon, authenticated;
-- Solo lectura: todo lo que escribe pasa por las funciones de abajo.
grant select on public.sales, public.sale_items, public.sale_payments, public.receivables,
  public.receivable_payments, public.receivable_notes to authenticated;

create policy sales_select on public.sales for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));
create policy sale_items_select on public.sale_items for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));
create policy sale_payments_select on public.sale_payments for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));
create policy receivables_select on public.receivables for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cuentas-por-cobrar'));
create policy receivable_payments_select on public.receivable_payments for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cuentas-por-cobrar'));
create policy receivable_notes_select on public.receivable_notes for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cuentas-por-cobrar'));

-- ---------------------------------------------------------------- Apoyo

create function private.assert_app_write(p_org uuid, p_app text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_write(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if not private.has_app(p_org, p_app) then raise exception 'app_no_contratada' using errcode = '42501'; end if;
end $$;

create function private.my_email(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select email from public.memberships where org_id = p_org and user_id = (select auth.uid())
$$;

create function private.org_today(p_org uuid) returns date
language sql stable security definer set search_path = '' as $$
  select private.today_in(country) from public.organizations where id = p_org
$$;

create function private.check_currency(p_org uuid, p_currency text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_currency is null or p_currency not in ('USD', (select currency from public.organizations where id = p_org)) then
    raise exception 'moneda_invalida' using errcode = 'P0001';
  end if;
end $$;

-- Cliente elegido de la lista, o creado en la misma operación. Nulo si no se indicó ninguno.
create function private.resolve_customer(p_org uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p_data ->> 'customer_id')::uuid; v_new jsonb := p_data -> 'customer';
begin
  if v_id is not null then
    if not exists (select 1 from public.customers where id = v_id and org_id = p_org) then
      raise exception 'cliente_invalido' using errcode = 'P0001';
    end if;
  elsif jsonb_typeof(v_new) = 'object' then
    begin
      insert into public.customers (org_id, name, tax_id, contact, email, phone, address)
      values (p_org, btrim(v_new ->> 'name'), nullif(btrim(v_new ->> 'tax_id'), ''), nullif(btrim(v_new ->> 'contact'), ''),
        nullif(btrim(v_new ->> 'email'), ''), nullif(btrim(v_new ->> 'phone'), ''), nullif(btrim(v_new ->> 'address'), ''))
      returning id into v_id;
    exception when unique_violation then
      raise exception 'cliente_repetido' using errcode = 'P0001';
    end;
  end if;
  return v_id;
end $$;

-- ------------------------------------------------------- Ventas (RPC)

-- p_data: customer_id | customer, quote_id, currency, tax_name, tax_rate, tax_included, note, due_on.
-- Lo que falte por pagar pasa a Cuentas por cobrar con vencimiento due_on.
create function public.register_sale(p_org uuid, p_key uuid, p_data jsonb, p_items jsonb, p_payments jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_number integer; v_code text; v_customer uuid; v_today date := private.org_today(p_org);
  v_currency text := upper(p_data ->> 'currency'); v_quote uuid := (p_data ->> 'quote_id')::uuid; v_due date := (p_data ->> 'due_on')::date;
  v_rate numeric(5, 2) := (p_data ->> 'tax_rate')::numeric; v_included boolean := (p_data ->> 'tax_included')::boolean;
  v_dec integer := case when upper(p_data ->> 'currency') = 'CLP' then 0 else 2 end;
  v_inventory boolean := private.has_app(p_org, 'inventario');
  v_sum numeric; v_sub numeric; v_tax numeric; v_paid numeric; v_item record; v_product public.products;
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
    if v_item.product is not null and v_inventory then
      select * into v_product from public.products where id = v_item.product and org_id = p_org and archived_at is null for update;
      if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
      if v_product.stock < v_item.q then raise exception 'stock_insuficiente' using errcode = 'P0001', detail = v_product.name; end if;
      perform private.apply_movement(p_org, v_product.id, 'out', -v_item.q, v_product.cost, 'Venta ' || v_code);
    end if;
    insert into public.sale_items (org_id, sale_id, position, product_id, sku, description, unit, quantity, unit_price, discount, total, unit_cost, moved_stock)
    values (p_org, v_id, v_item.pos, v_product.id, v_item.sku, v_item.description, v_item.unit, v_item.q, v_item.p, v_item.d,
      round(v_item.q * v_item.p * (100 - v_item.d) / 100, v_dec), v_product.cost, v_product.id is not null);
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

create function public.void_sale(p_org uuid, p_sale uuid, p_reason text)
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
  -- El candado de la deuda va primero: un abono simultáneo espera y ve la deuda cerrada.
  perform 1 from public.receivables where org_id = p_org and sale_id = p_sale for update;
  if exists (select 1 from public.receivables where org_id = p_org and sale_id = p_sale and paid > 0) then
    raise exception 'venta_con_abonos' using errcode = 'P0001';
  end if;
  update public.receivables set canceled_at = now(), cancel_reason = 'Venta anulada', next_contact_on = null where org_id = p_org and sale_id = p_sale;
  update public.sales set status = 'voided', voided_at = now(), voided_by_email = private.my_email(p_org), void_reason = btrim(p_reason) where id = p_sale;
  for v_i in select product_id, quantity, unit_cost from public.sale_items where sale_id = p_sale and moved_stock and product_id is not null order by position loop
    perform private.apply_movement(p_org, v_i.product_id, 'in', v_i.quantity, v_i.unit_cost, 'Anulación de ' || v_s.code);
  end loop;
  perform private.log(p_org, 'anular', 'venta', p_sale::text, jsonb_build_object('nombre', v_s.code, 'motivo', btrim(p_reason)));
end $$;

-- ------------------------------------------------- Cuentas por cobrar (RPC)

-- Deuda que no viene de una venta registrada aquí, por ejemplo la del cuaderno.
create function public.create_receivable(p_org uuid, p_key uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_customer uuid; v_currency text := upper(p_data ->> 'currency'); v_due date := (p_data ->> 'due_on')::date;
  v_issued date := coalesce((p_data ->> 'issued_on')::date, private.org_today(p_org)); v_amount numeric;
begin
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  perform pg_advisory_xact_lock(hashtextextended('cobranzas:' || p_org::text, 0));
  select id into v_id from public.receivables where org_id = p_org and client_key = p_key;
  if found then return v_id; end if;
  perform private.check_currency(p_org, v_currency);
  v_amount := round((p_data ->> 'amount')::numeric, case when v_currency = 'CLP' then 0 else 2 end);
  if v_amount is null or v_amount <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
  -- El vencimiento puede haber pasado ya: son deudas que se traen del cuaderno.
  if v_due is null or v_due < v_issued or v_issued > private.org_today(p_org) then raise exception 'vencimiento_invalido' using errcode = 'P0001'; end if;
  v_customer := private.resolve_customer(p_org, p_data);
  if v_customer is null then raise exception 'cliente_invalido' using errcode = 'P0001'; end if;
  insert into public.receivables (org_id, client_key, customer_id, concept, currency, amount, issued_on, due_on, created_by_email)
  values (p_org, p_key, v_customer, btrim(p_data ->> 'concept'), v_currency, v_amount, v_issued, v_due, private.my_email(p_org))
  returning id into v_id;
  perform private.log(p_org, 'crear', 'deuda', v_id::text, jsonb_build_object('nombre', btrim(p_data ->> 'concept'), 'importe', v_amount, 'moneda', v_currency));
  return v_id;
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create function public.record_receivable_payment(
  p_org uuid, p_receivable uuid, p_key uuid, p_amount numeric, p_method public.payment_method, p_reference text, p_paid_on date)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.receivables; v_amount numeric;
begin
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  -- La fila bloqueada pone en cola dos abonos simultáneos y también los reintentos.
  select * into v_r from public.receivables where id = p_receivable and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if exists (select 1 from public.receivable_payments where org_id = p_org and client_key = p_key) then return; end if;
  if v_r.canceled_at is not null then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  v_amount := round(p_amount, case when v_r.currency = 'CLP' then 0 else 2 end);
  if v_amount is null or v_amount <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
  if v_amount > v_r.amount - v_r.paid then raise exception 'abono_excede' using errcode = 'P0001'; end if;
  if p_paid_on is null or p_paid_on > private.org_today(p_org) or p_paid_on < v_r.issued_on then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  insert into public.receivable_payments (org_id, client_key, receivable_id, method, amount, reference, paid_on, created_by_email)
  values (p_org, p_key, p_receivable, p_method, v_amount, nullif(btrim(p_reference), ''), p_paid_on, private.my_email(p_org));
  update public.receivables set paid = paid + v_amount,
    next_contact_on = case when paid + v_amount = amount then null else next_contact_on end where id = p_receivable;
  perform private.log(p_org, 'abonar', 'deuda', p_receivable::text, jsonb_build_object('nombre', v_r.concept, 'importe', v_amount));
end $$;

create function public.void_receivable_payment(p_org uuid, p_payment uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.receivable_payments; v_r public.receivables;
begin
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  select r.* into v_r from public.receivables r join public.receivable_payments p on p.org_id = r.org_id and p.receivable_id = r.id
  where p.id = p_payment and p.org_id = p_org for update of r;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  select * into v_p from public.receivable_payments where id = p_payment for update;
  if v_p.voided_at is not null then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.receivable_payments set voided_at = now(), voided_by_email = private.my_email(p_org), void_reason = btrim(p_reason) where id = p_payment;
  update public.receivables set paid = paid - v_p.amount where id = v_r.id;
  perform private.log(p_org, 'anular_abono', 'deuda', v_r.id::text, jsonb_build_object('nombre', v_r.concept, 'importe', v_p.amount, 'motivo', btrim(p_reason)));
end $$;

create function public.add_collection_note(p_org uuid, p_receivable uuid, p_note text, p_next_on date, p_new_due date)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.receivables; v_today date := private.org_today(p_org);
begin
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  select * into v_r from public.receivables where id = p_receivable and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_r.canceled_at is not null or v_r.paid = v_r.amount then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if p_next_on < v_today or p_new_due < v_today then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  insert into public.receivable_notes (org_id, receivable_id, note, next_contact_on, old_due_on, new_due_on, created_by_email)
  values (p_org, p_receivable, btrim(p_note), p_next_on, case when p_new_due is not null then v_r.due_on end, p_new_due, private.my_email(p_org));
  update public.receivables set next_contact_on = p_next_on, due_on = coalesce(p_new_due, due_on) where id = p_receivable;
end $$;

-- Para deudas escritas por error o que ya no se cobrarán. La de una venta se cierra anulando la venta.
create function public.cancel_receivable(p_org uuid, p_receivable uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.receivables;
begin
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  select * into v_r from public.receivables where id = p_receivable and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_r.canceled_at is not null or v_r.paid = v_r.amount then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.receivables set canceled_at = now(), cancel_reason = btrim(p_reason), next_contact_on = null where id = p_receivable;
  perform private.log(p_org, 'cancelar', 'deuda', p_receivable::text, jsonb_build_object('nombre', v_r.concept, 'motivo', btrim(p_reason), 'saldo', v_r.amount - v_r.paid));
end $$;

-- ---------------------------------------------------------------- Lectura

create view public.sale_list with (security_invoker = true) as
  select s.id, s.org_id, s.number, s.code, s.status, s.customer_id, s.customer_data, s.customer_data ->> 'name' as customer_name,
    s.quote_id, s.sold_on, s.currency, s.tax_name, s.tax_rate, s.tax_included, s.subtotal, s.tax, s.total, s.paid, s.total - s.paid as credit,
    s.note, s.created_by_email, s.created_at, s.voided_at, s.voided_by_email, s.void_reason
  from public.sales s;

create view public.receivable_list with (security_invoker = true) as
  select r.id, r.org_id, r.customer_id, c.name as customer_name, c.phone as customer_phone, r.sale_id, r.concept, r.currency,
    r.amount, r.paid, r.amount - r.paid as balance, r.issued_on, r.due_on, r.next_contact_on, r.canceled_at, r.cancel_reason, r.created_by_email, r.created_at,
    case when r.canceled_at is not null then 'canceled' when r.paid = r.amount then 'paid'
      when r.due_on < t.today then 'overdue' when r.due_on = t.today then 'today' else 'open' end as state,
    case when r.canceled_at is null and r.paid < r.amount then greatest(t.today - r.due_on, 0) else 0 end as days_overdue,
    r.canceled_at is null and r.paid < r.amount as pending,
    r.canceled_at is null and r.paid < r.amount and r.due_on between t.today and t.today + 7 as due_week,
    r.canceled_at is null and r.paid < r.amount and r.next_contact_on <= t.today as contact_today
  from public.receivables r
  join public.organizations o on o.id = r.org_id
  join public.customers c on c.org_id = r.org_id and c.id = r.customer_id
  cross join lateral (select private.today_in(o.country) as today) t;
revoke all on public.sale_list, public.receivable_list from anon, authenticated;
grant select on public.sale_list, public.receivable_list to authenticated;

-- Soles y dólares no se suman: cada bloque separa por moneda.
create function public.sales_report(p_org uuid, p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with s as (select * from public.sales where org_id = p_org and status = 'completed' and sold_on between p_from and p_to),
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
    'margin', (select jsonb_build_object('net', round(coalesce(sum(net), 0), 2), 'cost', round(coalesce(sum(cost), 0), 2)) from i
      where cost > 0 and currency = (select currency from public.organizations where id = p_org)))
$$;

create function public.receivables_summary(p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total', count(*), 'pending', count(*) filter (where pending), 'overdue', count(*) filter (where state = 'overdue'),
    'contact_today', count(*) filter (where contact_today),
    'amounts', coalesce((select jsonb_agg(to_jsonb(a) order by a.currency) from (
      select currency, sum(balance) as pending, coalesce(sum(balance) filter (where state = 'overdue'), 0) as overdue,
        coalesce(sum(balance) filter (where due_week), 0) as week,
        coalesce(sum(balance) filter (where days_overdue between 1 and 30), 0) as d30,
        coalesce(sum(balance) filter (where days_overdue between 31 and 60), 0) as d60,
        coalesce(sum(balance) filter (where days_overdue > 60), 0) as d61
      from public.receivable_list where org_id = p_org and pending group by currency) a), '[]'))
  from public.receivable_list where org_id = p_org
$$;

grant execute on function
  public.register_sale(uuid, uuid, jsonb, jsonb, jsonb), public.void_sale(uuid, uuid, text),
  public.create_receivable(uuid, uuid, jsonb), public.record_receivable_payment(uuid, uuid, uuid, numeric, public.payment_method, text, date),
  public.void_receivable_payment(uuid, uuid, text), public.add_collection_note(uuid, uuid, text, date, date), public.cancel_receivable(uuid, uuid, text),
  public.sales_report(uuid, date, date), public.receivables_summary(uuid)
to authenticated;
revoke execute on function
  public.register_sale(uuid, uuid, jsonb, jsonb, jsonb), public.void_sale(uuid, uuid, text),
  public.create_receivable(uuid, uuid, jsonb), public.record_receivable_payment(uuid, uuid, uuid, numeric, public.payment_method, text, date),
  public.void_receivable_payment(uuid, uuid, text), public.add_collection_note(uuid, uuid, text, date, date), public.cancel_receivable(uuid, uuid, text),
  public.sales_report(uuid, date, date), public.receivables_summary(uuid)
from public, anon;

-- ---------------------------------------------------------------- Catálogo

update public.apps set is_available = true where slug in ('ventas', 'cuentas-por-cobrar');
insert into public.plans (id, name, price_usd, price_pen, max_users, max_products, is_public, sort_order) values
  ('ventas', 'Una aplicación (Clientes y ventas)', 12, 45, 2, 0, false, 1),
  ('cuentas-por-cobrar', 'Una aplicación (Cuentas por cobrar)', 12, 45, 2, 0, false, 1);
insert into public.plan_apps (plan_id, app_slug) values ('ventas', 'ventas'), ('cuentas-por-cobrar', 'cuentas-por-cobrar');
