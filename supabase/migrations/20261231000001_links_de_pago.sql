-- Links de pago: el negocio manda un enlace, su cliente paga directo a la cuenta
-- del negocio y avisa. DeveloClick nunca recibe ni mueve ese dinero.
-- Principio: lo que dice quien paga no marca nada como pagado. Solo el negocio,
-- después de ver el dinero, confirma; y si el link cobra una deuda, el abono se
-- registra con las mismas reglas de Cuentas por cobrar, en la misma transacción.

-- ---------------------------------------------------------------- Tablas

-- Dónde recibe el negocio. Quien abre un link ve las activas de esa moneda.
create table public.collection_accounts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  method public.payment_method not null check (method in ('wallet', 'transfer')),
  label text not null check (char_length(btrim(label)) between 2 and 40),
  holder text not null check (char_length(btrim(holder)) between 2 and 120),
  number text not null check (number ~ '^[0-9A-Z][0-9A-Z -]{4,38}[0-9A-Z]$'),
  -- Código para transferir desde otro banco (CCI en Perú, CLABE en México, IBAN en España).
  interbank text check (interbank ~ '^[0-9A-Z][0-9A-Z -]{4,38}[0-9A-Z]$'),
  currency char(3) not null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create index collection_accounts_idx on public.collection_accounts (org_id, created_at) where archived_at is null;

create table public.payment_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  client_key uuid not null,
  -- 244 bits al azar: quien no recibió el enlace no puede adivinarlo.
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  concept text not null check (char_length(btrim(concept)) between 1 and 160),
  customer_id uuid,
  receivable_id uuid,
  currency char(3) not null,
  amount numeric(16, 2) not null check (amount > 0),
  expires_on date not null,
  created_by_email text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_on date,
  paid_method public.payment_method,
  paid_reference text check (char_length(paid_reference) <= 80),
  confirmed_by_email text,
  canceled_at timestamptz,
  canceled_by_email text,
  cancel_reason text check (char_length(cancel_reason) between 3 and 300),
  unique (org_id, id),
  unique (org_id, client_key),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  foreign key (org_id, receivable_id) references public.receivables (org_id, id),
  check ((paid_at is null) = (paid_on is null) and (paid_at is null) = (paid_method is null))
);
create index payment_links_idx on public.payment_links (org_id, created_at desc);
create index payment_links_receivable_idx on public.payment_links (org_id, receivable_id) where receivable_id is not null;
create index payment_links_customer_idx on public.payment_links (org_id, customer_id) where customer_id is not null;

-- Avisos de «ya pagué». Los escribe alguien sin cuenta: son una afirmación, no un cobro.
create table public.payment_link_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  link_id uuid not null,
  account_id uuid not null,
  -- Copia de lo que vio al pagar: la cuenta puede cambiar después.
  account_label text not null,
  account_number text not null,
  method public.payment_method not null,
  payer_name text not null check (char_length(btrim(payer_name)) between 2 and 120),
  reference text not null check (reference ~ '^[0-9A-Z-]{4,40}$'),
  status text not null default 'new' check (status in ('new', 'confirmed', 'rejected')),
  reject_reason text check (char_length(reject_reason) between 3 and 300),
  reviewed_by_email text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (org_id, link_id) references public.payment_links (org_id, id) on delete cascade,
  foreign key (org_id, account_id) references public.collection_accounts (org_id, id),
  check ((status = 'rejected') = (reject_reason is not null))
);
create unique index payment_link_reports_open_idx on public.payment_link_reports (link_id) where status = 'new';
create index payment_link_reports_idx on public.payment_link_reports (org_id, link_id, created_at desc);
create index payment_link_reports_ref_idx on public.payment_link_reports (org_id, reference);

alter table public.collection_accounts enable row level security;
alter table public.payment_links enable row level security;
alter table public.payment_link_reports enable row level security;
revoke all on public.collection_accounts, public.payment_links, public.payment_link_reports from anon, authenticated;
-- Solo lectura: todo lo que escribe pasa por las funciones de abajo.
grant select on public.collection_accounts, public.payment_links, public.payment_link_reports to authenticated;

create policy collection_accounts_select on public.collection_accounts for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'links-de-pago'));
create policy payment_links_select on public.payment_links for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'links-de-pago'));
create policy payment_link_reports_select on public.payment_link_reports for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'links-de-pago'));

-- ---------------------------------------------------------------- Vistas

-- outdated: la deuda se canceló o ya falta menos de lo que pide el link.
create view public.payment_link_list with (security_invoker = true) as
  select l.id, l.org_id, l.token, l.concept, l.customer_id, c.name as customer_name, c.phone as customer_phone, l.receivable_id, l.currency, l.amount,
    l.expires_on, l.created_by_email, l.created_at, l.paid_at, l.paid_on, l.paid_method, l.paid_reference, l.confirmed_by_email,
    l.canceled_at, l.canceled_by_email, l.cancel_reason,
    case when l.canceled_at is not null then 'canceled' when l.paid_at is not null then 'paid'
      when exists (select 1 from public.payment_link_reports p where p.org_id = l.org_id and p.link_id = l.id and p.status = 'new') then 'reported'
      when r.id is not null and (r.canceled_at is not null or r.amount - r.paid < l.amount) then 'outdated'
      when l.expires_on < private.today_in(o.country) then 'expired' else 'pending' end as state
  from public.payment_links l
  join public.organizations o on o.id = l.org_id
  left join public.customers c on c.org_id = l.org_id and c.id = l.customer_id
  left join public.receivables r on r.org_id = l.org_id and r.id = l.receivable_id;

-- repeated: el mismo número de operación ya figura en otro cobro confirmado. Es un aviso
-- y no un bloqueo, porque dos bancos distintos pueden repetir un número.
create view public.payment_link_report_list with (security_invoker = true) as
  select p.*,
    exists (select 1 from public.payment_link_reports x where x.org_id = p.org_id and x.reference = p.reference and x.status = 'confirmed' and x.id <> p.id)
    or exists (select 1 from public.payment_links x where x.org_id = p.org_id and upper(x.paid_reference) = p.reference and x.canceled_at is null and x.id <> p.link_id)
    or exists (select 1 from public.receivable_payments x where x.org_id = p.org_id and upper(x.reference) = p.reference and x.voided_at is null and x.client_key <> p.link_id) as repeated
  from public.payment_link_reports p;
revoke all on public.payment_link_list, public.payment_link_report_list from anon, authenticated;
grant select on public.payment_link_list, public.payment_link_report_list to authenticated;

create function public.payment_links_summary(p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total', (select count(*) from public.payment_links where org_id = p_org),
    'reported', (select count(*) from public.payment_link_list where org_id = p_org and state = 'reported'),
    'accounts', (select count(*) from public.collection_accounts where org_id = p_org and archived_at is null),
    'amounts', (select coalesce(jsonb_agg(to_jsonb(x) order by x.currency), '[]'::jsonb) from (
      select l.currency, coalesce(sum(l.amount) filter (where l.state = 'pending'), 0) as pending,
        coalesce(sum(l.amount) filter (where l.state = 'reported'), 0) as reported,
        coalesce(sum(l.amount) filter (where l.state = 'paid' and l.paid_on >= date_trunc('month', private.today_in(o.country))::date), 0) as paid_month
      from public.payment_link_list l join public.organizations o on o.id = l.org_id where l.org_id = p_org group by l.currency) x))
$$;

-- ------------------------------------------------- Cuentas donde se recibe

-- Cambiar a dónde va el dinero es lo más delicado de esta aplicación: solo dueño y
-- administradores, y siempre queda en el historial quién y qué puso.
create function private.assert_accounts_manage(p_org uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_app_write(p_org, 'links-de-pago');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
end $$;

create function public.add_collection_account(p_org uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_accounts_manage(p_org);
  perform private.check_currency(p_org, p_data ->> 'currency');
  perform 1 from public.organizations where id = p_org for update;
  if (select count(*) from public.collection_accounts where org_id = p_org and archived_at is null) >= 8 then
    raise exception 'limite_cuentas' using errcode = 'P0001';
  end if;
  insert into public.collection_accounts (org_id, method, label, holder, number, interbank, currency)
  values (p_org, (p_data ->> 'method')::public.payment_method, btrim(p_data ->> 'label'), btrim(p_data ->> 'holder'),
    upper(btrim(p_data ->> 'number')), nullif(upper(btrim(p_data ->> 'interbank')), ''), p_data ->> 'currency')
  returning id into v_id;
  perform private.log(p_org, 'crear', 'cuenta_de_cobro', v_id::text, jsonb_build_object('nombre', btrim(p_data ->> 'label'), 'numero', upper(btrim(p_data ->> 'number'))));
  return v_id;
end $$;

-- Una cuenta no se edita: se quita y se agrega otra. Así el historial dice siempre qué se mostró.
create function public.archive_collection_account(p_org uuid, p_account uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.collection_accounts;
begin
  perform private.assert_accounts_manage(p_org);
  update public.collection_accounts set archived_at = now() where id = p_account and org_id = p_org and archived_at is null returning * into v;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  perform private.log(p_org, 'quitar', 'cuenta_de_cobro', p_account::text, jsonb_build_object('nombre', v.label, 'numero', v.number));
end $$;

-- ---------------------------------------------------------------- Links

-- p_data: concept, amount, currency, expires_on, customer_id | customer, receivable_id.
create function public.create_payment_link(p_org uuid, p_key uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_r public.receivables; v_debt uuid := (p_data ->> 'receivable_id')::uuid; v_customer uuid;
  v_currency text := p_data ->> 'currency'; v_amount numeric; v_expires date := (p_data ->> 'expires_on')::date; v_today date := private.org_today(p_org);
begin
  perform private.assert_app_write(p_org, 'links-de-pago');
  -- En cola con los reintentos del mismo envío.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || p_key::text, 0));
  select id into v_id from public.payment_links where org_id = p_org and client_key = p_key;
  if found then return v_id; end if;
  if (select count(*) from public.payment_links where org_id = p_org and created_at > now() - interval '1 day') >= 200 then
    raise exception 'limite_links' using errcode = 'P0001';
  end if;
  if v_debt is not null then
    perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
    select * into v_r from public.receivables where id = v_debt and org_id = p_org for share;
    if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
    if v_r.canceled_at is not null or v_r.paid = v_r.amount then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
    -- Moneda y cliente salen de la deuda, no de lo que mande el navegador.
    v_currency := v_r.currency; v_customer := v_r.customer_id;
  else
    perform private.check_currency(p_org, v_currency);
    v_customer := private.resolve_customer(p_org, p_data);
  end if;
  v_amount := round((p_data ->> 'amount')::numeric, case when v_currency = 'CLP' then 0 else 2 end);
  if v_amount is null or v_amount <= 0 then raise exception 'cantidad_invalida' using errcode = 'P0001'; end if;
  if v_debt is not null and v_amount > v_r.amount - v_r.paid then raise exception 'link_excede_deuda' using errcode = 'P0001'; end if;
  if v_expires is null or v_expires < v_today or v_expires > v_today + 365 then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.collection_accounts where org_id = p_org and archived_at is null and currency = v_currency) then
    raise exception 'sin_cuenta_de_cobro' using errcode = 'P0001';
  end if;
  insert into public.payment_links (org_id, client_key, concept, customer_id, receivable_id, currency, amount, expires_on, created_by_email)
  values (p_org, p_key, btrim(p_data ->> 'concept'), v_customer, v_debt, v_currency, v_amount, v_expires, private.my_email(p_org)) returning id into v_id;
  perform private.log(p_org, 'crear', 'link_de_pago', v_id::text, jsonb_build_object('nombre', btrim(p_data ->> 'concept'), 'importe', v_amount));
  return v_id;
end $$;

-- Quien confirma ya vio el dinero en su cuenta. Vale con aviso del cliente o sin él,
-- y también si el link venció: la plata llegó igual.
create function public.confirm_payment_link(p_org uuid, p_link uuid, p_method public.payment_method, p_reference text, p_paid_on date)
returns void language plpgsql security definer set search_path = '' as $$
declare v_l public.payment_links; v_today date := private.org_today(p_org); v_reference text := nullif(btrim(p_reference), ''); v_me text;
begin
  perform private.assert_app_write(p_org, 'links-de-pago');
  select * into v_l from public.payment_links where id = p_link and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_l.canceled_at is not null then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if v_l.paid_at is not null then return; end if;
  -- El efectivo se anota como venta o abono: así entra a la caja del día.
  if p_method is null or p_method = 'cash' then raise exception 'metodo_invalido' using errcode = 'P0001'; end if;
  if p_paid_on is null or p_paid_on > v_today or p_paid_on < v_today - 365 then raise exception 'fecha_invalida' using errcode = 'P0001'; end if;
  if v_l.receivable_id is not null then
    begin
      perform public.record_receivable_payment(p_org, v_l.receivable_id, v_l.id, v_l.amount, p_method, v_reference, p_paid_on);
    exception when raise_exception then
      if sqlerrm = 'abono_excede' or sqlerrm = 'estado_invalido' then raise exception 'link_excede_deuda' using errcode = 'P0001'; end if;
      raise;
    end;
  end if;
  v_me := private.my_email(p_org);
  update public.payment_links set paid_at = now(), paid_on = p_paid_on, paid_method = p_method, paid_reference = v_reference, confirmed_by_email = v_me where id = p_link;
  update public.payment_link_reports set status = 'confirmed', reviewed_at = now(), reviewed_by_email = v_me where link_id = p_link and status = 'new';
  perform private.log(p_org, 'confirmar_pago', 'link_de_pago', p_link::text, jsonb_build_object('nombre', v_l.concept, 'importe', v_l.amount));
end $$;

-- El motivo lo lee quien pagó: el link vuelve a quedar abierto para que avise de nuevo.
create function public.reject_link_report(p_org uuid, p_report uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_link uuid;
begin
  perform private.assert_app_write(p_org, 'links-de-pago');
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  select link_id into v_link from public.payment_link_reports where id = p_report and org_id = p_org;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  -- Mismo orden de bloqueo que al confirmar.
  perform 1 from public.payment_links where id = v_link for update;
  update public.payment_link_reports set status = 'rejected', reject_reason = btrim(p_reason), reviewed_at = now(), reviewed_by_email = private.my_email(p_org)
  where id = p_report and status = 'new';
  if not found then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  perform private.log(p_org, 'rechazar_aviso', 'link_de_pago', v_link::text, jsonb_build_object('motivo', btrim(p_reason)));
end $$;

create function public.cancel_payment_link(p_org uuid, p_link uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_l public.payment_links;
begin
  perform private.assert_app_write(p_org, 'links-de-pago');
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
  select * into v_l from public.payment_links where id = p_link and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_l.canceled_at is not null then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if v_l.paid_at is not null then
    if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
    -- Con deuda, lo que se anula es el abono; el link lo sigue (link_follows_payment).
    if v_l.receivable_id is not null then raise exception 'anula_abono_primero' using errcode = 'P0001'; end if;
  elsif exists (select 1 from public.payment_link_reports where link_id = p_link and status = 'new') then
    raise exception 'aviso_sin_revisar' using errcode = 'P0001';
  end if;
  update public.payment_links set canceled_at = now(), canceled_by_email = private.my_email(p_org), cancel_reason = btrim(p_reason) where id = p_link;
  perform private.log(p_org, 'anular', 'link_de_pago', p_link::text, jsonb_build_object('nombre', v_l.concept, 'motivo', btrim(p_reason)));
end $$;

create function private.link_follows_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.payment_links set canceled_at = now(), canceled_by_email = new.voided_by_email, cancel_reason = left('Abono anulado: ' || new.void_reason, 300)
  where org_id = new.org_id and id = new.client_key and receivable_id = new.receivable_id and paid_at is not null and canceled_at is null;
  return null;
end $$;
create trigger link_follows_payment after update of voided_at on public.receivable_payments
  for each row when (old.voided_at is null and new.voided_at is not null) execute function private.link_follows_payment();

-- --------------------------------- Página pública: solo el servidor (service_role)

-- Lo mínimo para pagar. No sale el nombre del cliente, ni correos, ni identificadores internos.
create function public.public_payment_link(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('company', o.name, 'country', o.country, 'phone', o.phone, 'concept', l.concept, 'amount', l.amount, 'currency', l.currency,
    'expires_on', l.expires_on, 'state', l.state, 'paid_on', case when l.state = 'paid' then l.paid_on end,
    'rejected', case when l.state = 'pending' then (select p.reject_reason from public.payment_link_reports p where p.link_id = l.id order by p.created_at desc limit 1) end,
    'accounts', case when l.state = 'pending' then (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'method', a.method, 'label', a.label, 'holder', a.holder,
        'number', a.number, 'interbank', a.interbank) order by a.created_at), '[]'::jsonb)
      from public.collection_accounts a where a.org_id = l.org_id and a.archived_at is null and a.currency = l.currency) else '[]'::jsonb end)
  from public.payment_link_list l join public.organizations o on o.id = l.org_id
  where l.token = p_token and private.has_app(l.org_id, 'links-de-pago')
$$;

-- Devuelve a quién avisar. No cambia el importe ni marca nada como pagado.
create function public.report_link_payment(p_token text, p_account uuid, p_payer text, p_reference text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_l public.payment_links; v_state text; v_a public.collection_accounts; v_ref text := upper(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'));
begin
  select * into v_l from public.payment_links where token = p_token for update;
  if not found or not private.has_app(v_l.org_id, 'links-de-pago') then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  select state into v_state from public.payment_link_list where id = v_l.id;
  if v_state = 'reported' then raise exception 'aviso_en_revision' using errcode = 'P0001'; end if;
  if v_state <> 'pending' then raise exception 'link_no_vigente' using errcode = 'P0001'; end if;
  if (select count(*) from public.payment_link_reports where link_id = v_l.id) >= 5 then raise exception 'limite_avisos' using errcode = 'P0001'; end if;
  select * into v_a from public.collection_accounts where id = p_account and org_id = v_l.org_id and archived_at is null and currency = v_l.currency;
  if not found then raise exception 'cuenta_no_vigente' using errcode = 'P0001'; end if;
  insert into public.payment_link_reports (org_id, link_id, account_id, account_label, account_number, method, payer_name, reference)
  values (v_l.org_id, v_l.id, v_a.id, v_a.label, v_a.number, v_a.method, btrim(p_payer), v_ref);
  return jsonb_build_object('link', v_l.id, 'concept', v_l.concept, 'amount', v_l.amount, 'currency', v_l.currency, 'account', v_a.label, 'reference', v_ref,
    'company', (select name from public.organizations where id = v_l.org_id),
    -- Quien creó el link, si sigue en la empresa; si no, el dueño.
    'email', (select m.email from public.memberships m where m.org_id = v_l.org_id and (m.email = v_l.created_by_email or m.role = 'owner')
      order by m.email = v_l.created_by_email desc nulls last, m.created_at limit 1));
end $$;

revoke execute on function
  private.assert_accounts_manage(uuid), private.link_follows_payment(), public.payment_links_summary(uuid),
  public.add_collection_account(uuid, jsonb), public.archive_collection_account(uuid, uuid), public.create_payment_link(uuid, uuid, jsonb),
  public.confirm_payment_link(uuid, uuid, public.payment_method, text, date), public.reject_link_report(uuid, uuid, text), public.cancel_payment_link(uuid, uuid, text),
  public.public_payment_link(text), public.report_link_payment(text, uuid, text, text)
from public, anon, authenticated;
grant execute on function
  public.payment_links_summary(uuid), public.add_collection_account(uuid, jsonb), public.archive_collection_account(uuid, uuid), public.create_payment_link(uuid, uuid, jsonb),
  public.confirm_payment_link(uuid, uuid, public.payment_method, text, date), public.reject_link_report(uuid, uuid, text), public.cancel_payment_link(uuid, uuid, text)
to authenticated;
grant execute on function public.public_payment_link(text), public.report_link_payment(text, uuid, text, text) to service_role;

insert into public.apps (slug, name, is_available) values ('links-de-pago', 'Links de pago', true);
insert into public.plan_apps (plan_id, app_slug) select id, 'links-de-pago' from public.plans where id in ('basico', 'business', 'pro');
