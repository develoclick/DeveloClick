-- Microapp de cotizaciones
-- Principio: lo enviado no cambia. Al emitir se numera, se copian los datos de
-- cliente y emisor, y desde ahí solo se mueve el estado. Para corregir se crea
-- otra versión con el mismo número. Los totales los calcula siempre la base.

create type public.quote_status as enum ('draft', 'sent', 'accepted', 'rejected', 'replaced');

-- Compartida con la futura aplicación de ventas.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  tax_id text check (char_length(tax_id) between 1 and 20),
  contact text check (char_length(contact) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  address text check (char_length(address) <= 200),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create unique index customers_tax_idx on public.customers (org_id, lower(tax_id)) where tax_id is not null;
create index customers_list_idx on public.customers (org_id, name) where archived_at is null;

create table public.quote_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  prefix text not null default 'COT' check (prefix ~ '^[A-Z0-9]{1,8}$'),
  -- Para continuar la numeración que la empresa ya traía.
  start_number integer not null default 1 check (start_number between 1 and 9999999),
  tax_name text not null check (char_length(btrim(tax_name)) between 1 and 20),
  tax_rate numeric(5, 2) not null check (tax_rate between 0 and 100),
  tax_included boolean not null default true,
  validity_days integer not null default 15 check (validity_days between 1 and 365),
  terms text check (char_length(terms) <= 2000),
  -- PNG en base64, ya reducido por el navegador. Cabe en la fila y evita un
  -- almacén de archivos con sus propios permisos.
  logo text check (char_length(logo) <= 600000)
);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  customer_id uuid not null,
  -- Nulo en borrador: numerar al emitir es lo que evita saltos.
  number integer check (number > 0),
  version integer not null default 1 check (version > 0),
  code text,
  status public.quote_status not null default 'draft',
  subject text check (char_length(subject) <= 160),
  currency char(3) not null,
  tax_name text not null check (char_length(btrim(tax_name)) between 1 and 20),
  tax_rate numeric(5, 2) not null check (tax_rate between 0 and 100),
  tax_included boolean not null,
  valid_until date not null,
  terms text check (char_length(terms) <= 2000),
  subtotal numeric(16, 2) not null default 0,
  tax numeric(16, 2) not null default 0,
  total numeric(16, 2) not null default 0,
  next_action text check (char_length(next_action) <= 200),
  next_action_on date,
  -- Copias tomadas al emitir.
  customer_data jsonb,
  issuer_data jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  closed_at timestamptz,
  unique (org_id, id),
  unique (org_id, number, version),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  check (status = 'draft' or (number is not null and code is not null and sent_at is not null
    and customer_data is not null and issuer_data is not null))
);
create index quotes_list_idx on public.quotes (org_id, created_at desc);
create index quotes_customer_idx on public.quotes (org_id, customer_id);

create table public.quote_items (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  quote_id uuid not null,
  position integer not null,
  -- Solo sirve para mostrar el stock. Nombre y precio son copias propias.
  product_id uuid,
  sku text check (char_length(sku) <= 60),
  description text not null check (char_length(btrim(description)) between 1 and 300),
  unit text not null check (char_length(unit) between 1 and 20),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_price numeric(14, 4) not null check (unit_price >= 0),
  discount numeric(5, 2) not null default 0 check (discount between 0 and 100),
  total numeric(16, 2) not null,
  unique (quote_id, position),
  foreign key (org_id, quote_id) references public.quotes (org_id, id) on delete cascade,
  foreign key (org_id, product_id) references public.products (org_id, id) on delete set null (product_id)
);
create index quote_items_product_idx on public.quote_items (org_id, product_id);

-- ---------------------------------------------------------------- RLS

alter table public.customers enable row level security;
alter table public.quote_settings enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
revoke all on public.customers, public.quote_settings, public.quotes, public.quote_items from anon, authenticated;

grant select on public.customers, public.quote_settings, public.quotes, public.quote_items to authenticated;
grant insert (org_id, name, tax_id, contact, email, phone, address),
  update (name, tax_id, contact, email, phone, address, archived_at) on public.customers to authenticated;
-- De una cotización solo se escribe directamente el seguimiento.
grant update (next_action, next_action_on), delete on public.quotes to authenticated;

create policy customers_select on public.customers for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cotizaciones'));
create policy customers_insert on public.customers for insert to authenticated
  with check (private.can_write(org_id) and private.has_app(org_id, 'cotizaciones'));
create policy customers_update on public.customers for update to authenticated
  using (private.can_write(org_id) and private.has_app(org_id, 'cotizaciones'))
  with check (private.can_write(org_id) and private.has_app(org_id, 'cotizaciones'));

create policy quote_settings_select on public.quote_settings for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cotizaciones'));

create policy quotes_select on public.quotes for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cotizaciones'));
create policy quotes_update on public.quotes for update to authenticated
  using (private.can_write(org_id) and private.has_app(org_id, 'cotizaciones'))
  with check (private.can_write(org_id) and private.has_app(org_id, 'cotizaciones'));
create policy quotes_delete on public.quotes for delete to authenticated
  using (status = 'draft' and private.can_write(org_id) and private.has_app(org_id, 'cotizaciones'));

create policy quote_items_select on public.quote_items for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'cotizaciones'));

-- ---------------------------------------------------------------- Apoyo

-- Fecha de hoy en el país de la empresa: en UTC, una cotización peruana
-- vencería cinco horas antes de terminar el día.
create function private.today_in(p_country text)
returns date language sql stable set search_path = '' as $$
  select (now() at time zone case p_country
    when 'MX' then 'America/Mexico_City' when 'CO' then 'America/Bogota' when 'CL' then 'America/Santiago'
    when 'EC' then 'America/Guayaquil' when 'ES' then 'Europe/Madrid' else 'America/Lima' end)::date
$$;
grant execute on function private.today_in(text) to authenticated;

create function private.assert_quotes_write(p_org uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_write(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if not private.has_app(p_org, 'cotizaciones') then raise exception 'app_no_contratada' using errcode = '42501'; end if;
end $$;

-- El impuesto se redondea una sola vez, sobre la suma de las líneas.
create function private.recalculate_quote(p_quote uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_q public.quotes; v_sum numeric; v_sub numeric; v_tax numeric; v_dec integer;
begin
  select * into v_q from public.quotes where id = p_quote;
  v_dec := case when v_q.currency = 'CLP' then 0 else 2 end;
  select coalesce(sum(total), 0) into v_sum from public.quote_items where quote_id = p_quote;
  if v_q.tax_included then
    v_sub := round(v_sum / (1 + v_q.tax_rate / 100), v_dec);
    v_tax := v_sum - v_sub;
  else
    v_sub := v_sum;
    v_tax := round(v_sum * v_q.tax_rate / 100, v_dec);
  end if;
  if v_sub + v_tax > 999999999999 then raise exception 'importe_excesivo' using errcode = 'P0001'; end if;
  update public.quotes set subtotal = v_sub, tax = v_tax, total = v_sub + v_tax, updated_at = now() where id = p_quote;
end $$;

-- ------------------------------------------------------- Operaciones (RPC)

-- Crea o reemplaza un borrador. p_data.customer crea al cliente en la misma operación.
create function public.save_quote(p_org uuid, p_quote uuid, p_data jsonb, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := p_quote; v_customer uuid := (p_data ->> 'customer_id')::uuid; v_status public.quote_status;
  v_currency text := upper(p_data ->> 'currency'); v_new jsonb := p_data -> 'customer'; v_item jsonb; v_pos integer := 0;
begin
  perform private.assert_quotes_write(p_org);
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'sin_lineas' using errcode = 'P0001';
  end if;
  if v_currency is null or v_currency not in ('USD', (select currency from public.organizations where id = p_org)) then
    raise exception 'moneda_invalida' using errcode = 'P0001';
  end if;

  if p_quote is not null then
    select status into v_status from public.quotes where id = p_quote and org_id = p_org for update;
    if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
    if v_status <> 'draft' then raise exception 'cotizacion_emitida' using errcode = 'P0001'; end if;
  end if;

  if v_customer is null and jsonb_typeof(v_new) = 'object' then
    begin
      insert into public.customers (org_id, name, tax_id, contact, email, phone, address)
      values (p_org, btrim(v_new ->> 'name'), nullif(btrim(v_new ->> 'tax_id'), ''), nullif(btrim(v_new ->> 'contact'), ''),
        nullif(btrim(v_new ->> 'email'), ''), nullif(btrim(v_new ->> 'phone'), ''), nullif(btrim(v_new ->> 'address'), ''))
      returning id into v_customer;
    exception when unique_violation then
      raise exception 'cliente_repetido' using errcode = 'P0001';
    end;
  elsif not exists (select 1 from public.customers where id = v_customer and org_id = p_org) then
    raise exception 'cliente_invalido' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.quotes (org_id, customer_id, currency, tax_name, tax_rate, tax_included, valid_until, created_by, created_by_email)
    values (p_org, v_customer, v_currency, btrim(p_data ->> 'tax_name'), (p_data ->> 'tax_rate')::numeric,
      (p_data ->> 'tax_included')::boolean, (p_data ->> 'valid_until')::date, auth.uid(),
      (select email from public.memberships where org_id = p_org and user_id = auth.uid()))
    returning id into v_id;
  end if;
  update public.quotes set customer_id = v_customer, currency = v_currency,
    subject = nullif(btrim(p_data ->> 'subject'), ''), terms = nullif(btrim(p_data ->> 'terms'), ''),
    tax_name = btrim(p_data ->> 'tax_name'), tax_rate = (p_data ->> 'tax_rate')::numeric,
    tax_included = (p_data ->> 'tax_included')::boolean, valid_until = (p_data ->> 'valid_until')::date
  where id = v_id;

  delete from public.quote_items where quote_id = v_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pos := v_pos + 1;
    insert into public.quote_items (org_id, quote_id, position, product_id, sku, description, unit, quantity, unit_price, discount, total)
    select p_org, v_id, v_pos, (v_item ->> 'product_id')::uuid, nullif(btrim(v_item ->> 'sku'), ''), btrim(v_item ->> 'description'),
      coalesce(nullif(btrim(v_item ->> 'unit'), ''), 'unidad'), x.q, x.p, x.d,
      round(x.q * x.p * (100 - x.d) / 100, case when v_currency = 'CLP' then 0 else 2 end)
    -- Se redondea antes de multiplicar: el total debe salir de lo que se guarda.
    from (select (v_item ->> 'quantity')::numeric(14, 3) q, (v_item ->> 'unit_price')::numeric(14, 4) p,
      coalesce((v_item ->> 'discount')::numeric(5, 2), 0) d) x;
  end loop;
  perform private.recalculate_quote(v_id);
  return v_id;
exception
  when numeric_value_out_of_range then raise exception 'importe_excesivo' using errcode = 'P0001';
end $$;

create function public.set_quote_status(p_org uuid, p_quote uuid, p_status public.quote_status)
returns text language plpgsql security definer set search_path = '' as $$
declare v_q public.quotes; v_s public.quote_settings; v_o public.organizations;
begin
  perform private.assert_quotes_write(p_org);
  -- Toda emisión de la empresa pasa de una en una: así no se repite ni salta un número.
  perform pg_advisory_xact_lock(hashtextextended('cotizaciones:' || p_org::text, 0));
  select * into v_q from public.quotes where id = p_quote and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;

  if v_q.status = 'draft' and p_status = 'sent' then
    select * into v_o from public.organizations where id = p_org;
    select * into v_s from public.quote_settings where org_id = p_org;
    if v_q.valid_until < private.today_in(v_o.country) then raise exception 'vigencia_pasada' using errcode = 'P0001'; end if;
    if v_q.number is null then
      select greatest(coalesce(max(number), 0) + 1, coalesce(v_s.start_number, 1)) into v_q.number
      from public.quotes where org_id = p_org;
    else
      if exists (select 1 from public.quotes where org_id = p_org and number = v_q.number and status = 'accepted') then
        raise exception 'version_aceptada' using errcode = 'P0001';
      end if;
      update public.quotes set status = 'replaced', updated_at = now(), next_action = null, next_action_on = null
      where org_id = p_org and number = v_q.number and status in ('sent', 'rejected');
    end if;
    v_q.code := coalesce(v_s.prefix, 'COT') || '-' || lpad(v_q.number::text, greatest(6, length(v_q.number::text)), '0')
      || case when v_q.version > 1 then '-V' || v_q.version else '' end;
    update public.quotes set status = 'sent', number = v_q.number, code = v_q.code, sent_at = now(), updated_at = now(),
      customer_data = (select jsonb_build_object('name', name, 'tax_id', tax_id, 'contact', contact, 'email', email, 'phone', phone, 'address', address)
        from public.customers where id = v_q.customer_id),
      issuer_data = jsonb_build_object('name', v_o.name, 'tax_id', v_o.tax_id, 'phone', v_o.phone, 'address', v_o.address, 'country', v_o.country)
    where id = p_quote;
  elsif (v_q.status = 'sent' and p_status in ('accepted', 'rejected'))
     or (v_q.status in ('accepted', 'rejected') and p_status = 'sent') then
    update public.quotes set status = p_status, updated_at = now(),
      closed_at = case when p_status = 'sent' then null else now() end
    where id = p_quote;
  else
    raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  perform private.log(p_org, case p_status when 'accepted' then 'aceptar' when 'rejected' then 'rechazar'
    else case v_q.status when 'draft' then 'emitir' else 'reabrir' end end, 'cotizacion', p_quote::text, jsonb_build_object('nombre', v_q.code));
  return v_q.code;
end $$;

-- p_version: misma cotización corregida. Si no, una nueva a partir de esta.
create function public.copy_quote(p_org uuid, p_quote uuid, p_version boolean, p_valid_until date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_q public.quotes; v_id uuid;
begin
  perform private.assert_quotes_write(p_org);
  perform pg_advisory_xact_lock(hashtextextended('cotizaciones:' || p_org::text, 0));
  select * into v_q from public.quotes where id = p_quote and org_id = p_org;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if p_version then
    if v_q.status not in ('sent', 'rejected') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
    -- Si ya hay una corrección en curso se continúa esa.
    select id into v_id from public.quotes where org_id = p_org and number = v_q.number and status = 'draft';
    if found then return v_id; end if;
  end if;
  insert into public.quotes (org_id, customer_id, number, version, subject, currency, tax_name, tax_rate, tax_included, valid_until, terms,
    subtotal, tax, total, created_by, created_by_email)
  values (p_org, v_q.customer_id, case when p_version then v_q.number end,
    case when p_version then (select max(version) + 1 from public.quotes where org_id = p_org and number = v_q.number) else 1 end,
    v_q.subject, v_q.currency, v_q.tax_name, v_q.tax_rate, v_q.tax_included, p_valid_until, v_q.terms, v_q.subtotal, v_q.tax, v_q.total,
    auth.uid(), (select email from public.memberships where org_id = p_org and user_id = auth.uid()))
  returning id into v_id;
  insert into public.quote_items (org_id, quote_id, position, product_id, sku, description, unit, quantity, unit_price, discount, total)
  select org_id, v_id, position, product_id, sku, description, unit, quantity, unit_price, discount, total
  from public.quote_items where quote_id = p_quote;
  return v_id;
end $$;

create function private.assert_quotes_manage(p_org uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform private.assert_quotes_write(p_org);
end $$;

create function public.save_quote_settings(p_org uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_quotes_manage(p_org);
  insert into public.quote_settings as s (org_id, prefix, start_number, tax_name, tax_rate, tax_included, validity_days, terms)
  values (p_org, upper(btrim(p_data ->> 'prefix')), (p_data ->> 'start_number')::integer, btrim(p_data ->> 'tax_name'),
    (p_data ->> 'tax_rate')::numeric, (p_data ->> 'tax_included')::boolean, (p_data ->> 'validity_days')::integer,
    nullif(btrim(p_data ->> 'terms'), ''))
  on conflict (org_id) do update set prefix = excluded.prefix, start_number = excluded.start_number, tax_name = excluded.tax_name,
    tax_rate = excluded.tax_rate, tax_included = excluded.tax_included, validity_days = excluded.validity_days, terms = excluded.terms;
  perform private.log(p_org, 'configurar', 'cotizaciones', null, p_data);
end $$;

-- Requiere haber guardado antes los ajustes. p_logo nulo lo retira.
create function public.set_quote_logo(p_org uuid, p_logo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_quotes_manage(p_org);
  update public.quote_settings set logo = p_logo where org_id = p_org;
  if not found then raise exception 'sin_ajustes' using errcode = 'P0001'; end if;
end $$;

grant execute on function
  public.save_quote(uuid, uuid, jsonb, jsonb), public.set_quote_status(uuid, uuid, public.quote_status),
  public.copy_quote(uuid, uuid, boolean, date), public.save_quote_settings(uuid, jsonb), public.set_quote_logo(uuid, text)
to authenticated;
revoke execute on function
  public.save_quote(uuid, uuid, jsonb, jsonb), public.set_quote_status(uuid, uuid, public.quote_status),
  public.copy_quote(uuid, uuid, boolean, date), public.save_quote_settings(uuid, jsonb), public.set_quote_logo(uuid, text)
from public, anon;

-- ---------------------------------------------------------------- Lectura

-- «Vencida» no se guarda: depende del día en que se mira.
create view public.quote_list with (security_invoker = true) as
  select q.id, q.org_id, q.customer_id, q.number, q.version, q.code, q.subject, q.currency,
    q.tax_name, q.tax_rate, q.tax_included, q.valid_until, q.terms, q.subtotal, q.tax, q.total,
    q.next_action, q.next_action_on, q.customer_data, q.issuer_data, q.created_by_email, q.created_at, q.sent_at, q.closed_at,
    coalesce(q.customer_data ->> 'name', c.name) as customer_name,
    case when q.status = 'sent' and q.valid_until < private.today_in(o.country) then 'expired' else q.status::text end as state,
    q.status = 'sent' and q.valid_until between private.today_in(o.country) and private.today_in(o.country) + 3 as expiring,
    q.status in ('draft', 'sent') and q.next_action_on <= private.today_in(o.country) as follow_up
  from public.quotes q
  join public.organizations o on o.id = q.org_id
  join public.customers c on c.org_id = q.org_id and c.id = q.customer_id;
revoke all on public.quote_list from anon, authenticated;
grant select on public.quote_list to authenticated;

create function public.quotes_summary(p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total', count(*),
    'open', count(*) filter (where state = 'sent'),
    'expiring', count(*) filter (where expiring),
    'expired', count(*) filter (where state = 'expired'),
    'follow_up', count(*) filter (where follow_up),
    -- Sin tipo de cambio: soles y dólares no se suman.
    'amounts', coalesce((select jsonb_agg(jsonb_build_object('currency', a.currency, 'total', a.total) order by a.currency)
      from (select currency, sum(total) total from public.quote_list where org_id = p_org and state = 'sent' group by currency) a), '[]'::jsonb))
  from public.quote_list where org_id = p_org
$$;
grant execute on function public.quotes_summary(uuid) to authenticated;
revoke execute on function public.quotes_summary(uuid) from public, anon;

-- ---------------------------------------------------------------- Catálogo

update public.apps set is_available = true where slug = 'cotizaciones';

-- «Una aplicación» también se puede contratar con Cotizaciones. No se lista aparte
-- en la web: es el mismo plan y precio con otra aplicación.
insert into public.plans (id, name, price_usd, price_pen, max_users, max_products, is_public, sort_order)
values ('cotizaciones', 'Una aplicación (Cotizaciones)', 12, 45, 2, 0, false, 1);
insert into public.plan_apps (plan_id, app_slug) values ('cotizaciones', 'cotizaciones');
