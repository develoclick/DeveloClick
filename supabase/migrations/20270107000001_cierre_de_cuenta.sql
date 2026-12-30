-- Cerrar la cuenta de una empresa. Tres pasos separados:
--   1. La persona dueña la cierra: nadie entra, no hay cobros y los datos siguen guardados.
--   2. Mientras no se borre, puede reabrirla.
--   3. Pasados 30 días, el equipo de DeveloClick confirma el borrado definitivo. Nada se borra solo.

alter table public.organizations
  add column closed_at timestamptz,
  add column closed_by_email text check (char_length(closed_by_email) <= 254),
  add column close_reason text check (char_length(close_reason) <= 500),
  add constraint organizations_closed_check check (closed_at is not null or (closed_by_email is null and close_reason is null));

-- Lo único que queda de una empresa eliminada: quién era y qué pagó a DeveloClick.
create table private.closed_accounts (
  org_id uuid primary key,
  name text not null,
  tax_id text,
  country char(2) not null,
  created_at timestamptz not null,
  closed_at timestamptz not null,
  deleted_at timestamptz not null default now(),
  payments jsonb not null default '[]'::jsonb
);
alter table private.closed_accounts enable row level security;
revoke all on private.closed_accounts from public, anon, authenticated, service_role;

-- ------------------------------------- Una cuenta cerrada no da acceso a nada

-- Sin plan vigente se apagan las aplicaciones, los links de pago y las invitaciones.
create or replace function private.live_plans(p_org uuid)
returns setof text language sql stable security definer set search_path = '' as $$
  select s.plan_id from public.subscriptions s join public.organizations o on o.id = s.org_id
  where s.org_id = p_org and o.closed_at is null
    and (
      (s.status in ('trialing', 'active', 'canceled') and s.current_period_end > now())
      or (s.status = 'past_due' and s.current_period_end + interval '7 days' > now())
    )
$$;

create or replace function private.can_manage(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(p_org) in ('owner', 'admin'), false)
    and exists (select 1 from public.organizations where id = p_org and closed_at is null)
$$;

create or replace function private.can_write(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(p_org) in ('owner', 'admin', 'employee'), false)
    and exists (select 1 from public.organizations where id = p_org and closed_at is null)
$$;

-- ------------------------------------- Cerrar, reabrir y salir

create function private.owner_emails(p_org uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(email order by created_at), '[]'::jsonb) from public.memberships where org_id = p_org and role = 'owner'
$$;

-- El cobro automático se cancela antes, desde el servidor. Aquí solo se comprueba.
create function public.close_organization(p_org uuid, p_name text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.organizations;
begin
  if private.role_in(p_org) is distinct from 'owner' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  -- El mismo cerrojo que al contratar: no se puede empezar a pagar mientras se cierra.
  perform pg_advisory_xact_lock(hashtextextended('pagos:' || p_org::text, 0));
  select * into v_o from public.organizations where id = p_org for update;
  if v_o.closed_at is not null then raise exception 'cuenta_cerrada' using errcode = 'P0001'; end if;
  if lower(btrim(coalesce(p_name, ''))) <> lower(btrim(v_o.name)) then raise exception 'nombre_no_coincide' using errcode = 'P0001'; end if;
  if exists (select 1 from public.subscriptions where org_id = p_org and provider = 'mercadopago' and status in ('active', 'past_due'))
     or exists (select 1 from public.checkouts where org_id = p_org and provider_ref is not null and status in ('pending', 'authorized')) then
    raise exception 'suscripcion_activa' using errcode = 'P0001';
  end if;
  update public.organizations set closed_at = now(), close_reason = nullif(btrim(p_reason), ''),
    closed_by_email = (select email from public.memberships where org_id = p_org and user_id = auth.uid())
  where id = p_org;
  perform private.log(p_org, 'cerrar', 'organizacion', p_org::text, '{}');
  return jsonb_build_object('company', v_o.name, 'emails', private.owner_emails(p_org), 'delete_after', now() + interval '30 days');
end $$;

create function public.reopen_organization(p_org uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.organizations;
begin
  if private.role_in(p_org) is distinct from 'owner' then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into v_o from public.organizations where id = p_org for update;
  if v_o.closed_at is null then raise exception 'cuenta_no_cerrada' using errcode = 'P0001'; end if;
  update public.organizations set closed_at = null, closed_by_email = null, close_reason = null where id = p_org;
  perform private.log(p_org, 'reabrir', 'organizacion', p_org::text, '{}');
  return jsonb_build_object('company', v_o.name, 'emails', private.owner_emails(p_org));
end $$;

-- Quien fue invitado puede irse por su cuenta. Lo que registró queda en la empresa.
create function public.leave_organization(p_org uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_m public.memberships;
begin
  perform pg_advisory_xact_lock(hashtextextended('miembros:' || p_org::text, 0));
  select * into v_m from public.memberships where org_id = p_org and user_id = auth.uid();
  if not found then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if v_m.role = 'owner' and (select count(*) from public.memberships where org_id = p_org and role = 'owner') = 1 then
    raise exception 'ultimo_propietario' using errcode = 'P0001';
  end if;
  delete from public.memberships where org_id = p_org and user_id = v_m.user_id;
  perform private.log(p_org, 'salir', 'usuario', v_m.email, '{}');
end $$;

-- ------------------------------------- Borrado definitivo, solo el equipo de DeveloClick

create function public.admin_closure(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return (select jsonb_build_object('closed_at', o.closed_at, 'by', o.closed_by_email, 'reason', o.close_reason, 'delete_after', o.closed_at + interval '30 days',
      'ready', o.closed_at + interval '30 days' <= now(),
      -- Con un comprobante en camino a SUNAT todavía hace falta la conexión con Nubefact.
      'waiting', (select count(*) from public.electronic_documents d where d.org_id = o.id and not d.is_demo and d.status in ('pending', 'sent', 'voiding')))
    from public.organizations o where o.id = p_org and o.closed_at is not null);
end $$;

create function public.admin_delete_organization(p_org uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.organizations; v_owners uuid[]; v_emails jsonb;
begin
  perform private.assert_platform_admin();
  select * into v_o from public.organizations where id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_o.closed_at is null then raise exception 'cuenta_no_cerrada' using errcode = 'P0001'; end if;
  if v_o.closed_at + interval '30 days' > now() then raise exception 'plazo_no_cumplido' using errcode = 'P0001'; end if;
  if lower(btrim(coalesce(p_name, ''))) <> lower(btrim(v_o.name)) then raise exception 'nombre_no_coincide' using errcode = 'P0001'; end if;
  if exists (select 1 from public.electronic_documents where org_id = p_org and not is_demo and status in ('pending', 'sent', 'voiding')) then
    raise exception 'comprobantes_en_proceso' using errcode = 'P0001';
  end if;
  v_emails := private.owner_emails(p_org);
  -- El acceso de los dueños se borra con la empresa, salvo que tengan otra o sean del equipo.
  -- El de los demás se conserva: es suyo y no pidieron borrarlo.
  select coalesce(array_agg(m.user_id), '{}') into v_owners from public.memberships m
  where m.org_id = p_org and m.role = 'owner'
    and not exists (select 1 from public.memberships x where x.user_id = m.user_id and x.org_id <> p_org)
    and not exists (select 1 from public.platform_admins a where a.user_id = m.user_id);
  insert into private.closed_accounts (org_id, name, tax_id, country, created_at, closed_at, payments)
  values (p_org, v_o.name, v_o.tax_id, v_o.country, v_o.created_at, v_o.closed_at,
    (select coalesce(jsonb_agg(to_jsonb(i) - 'org_id' order by i.at), '[]'::jsonb) from private.platform_income i where i.org_id = p_org));
  delete from public.organizations where id = p_org;
  delete from auth.users where id = any(v_owners);
  return jsonb_build_object('company', v_o.name, 'emails', v_emails, 'users', cardinality(v_owners));
end $$;

revoke execute on function private.owner_emails(uuid), public.close_organization(uuid, text, text), public.reopen_organization(uuid), public.leave_organization(uuid),
  public.admin_closure(uuid), public.admin_delete_organization(uuid, text) from public, anon, authenticated;
grant execute on function public.close_organization(uuid, text, text), public.reopen_organization(uuid), public.leave_organization(uuid),
  public.admin_closure(uuid), public.admin_delete_organization(uuid, text) to authenticated;

-- ------------------------------------- Lo que ya existía y ahora distingue las cuentas cerradas

-- Igual que antes, con el estado «cerrada».
create or replace view private.company_status as
select o.id as org_id, s.plan_id, s.provider, s.current_period_end as ends,
  case when o.closed_at is not null then 'cerrada' when s.id is null then 'sin_plan' when not s.live then 'vencido' when s.status = 'active' then 'activo'
    when s.status = 'trialing' then 'prueba' when s.status = 'past_due' then 'pendiente' else 'cancelado' end as stage
from public.organizations o
left join lateral (
  select x.*, (x.status in ('trialing', 'active', 'canceled') and x.current_period_end > now())
    or (x.status = 'past_due' and x.current_period_end + interval '7 days' > now()) as live
  from public.subscriptions x where x.org_id = o.id
  order by 9 desc, x.status = 'active' desc, x.current_period_end desc limit 1
) s on true;

-- Igual que antes, más lo pagado por empresas eliminadas.
create or replace view private.platform_income as
select 'o' || provider_payment_id as key, p.org_id, p.paid_at as at, p.amount, p.currency::text as currency, 'mercadopago' as method, c.plan_id, 1 as months
from public.subscription_payments p join public.checkouts c on c.id = p.checkout_id where p.applied
union all
select 'r' || id, org_id, coalesce(reviewed_at, created_at), amount, currency::text, method, plan_id, months
from public.payment_reports where status = 'approved'
union all
-- Lo que pagó una empresa ya eliminada sigue siendo ingreso de DeveloClick.
select x.key, c.org_id, x.at, x.amount, x.currency, x.method, x.plan_id, x.months
from private.closed_accounts c cross join lateral jsonb_to_recordset(c.payments)
  as x(key text, at timestamptz, amount numeric(10, 2), currency text, method text, plan_id text, months integer);

-- Igual que antes, con el nombre de las empresas eliminadas.
create or replace function public.admin_income()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_month date := date_trunc('month', now() at time zone 'America/Lima')::date;
begin
  perform private.assert_platform_admin();
  return jsonb_build_object(
    'total', (select coalesce(sum(amount), 0) from private.platform_income where currency = 'PEN'),
    'months', (select jsonb_agg(jsonb_build_object('m', g.m, 'amount', coalesce(p.a, 0), 'n', coalesce(p.n, 0)) order by g.m)
      from (select (v_month - make_interval(months => i))::date m from generate_series(0, 11) i) g
      left join (select date_trunc('month', at at time zone 'America/Lima')::date m, sum(amount) a, count(*) n from private.platform_income where currency = 'PEN' group by 1) p on p.m = g.m),
    'methods', (select coalesce(jsonb_agg(jsonb_build_object('method', method, 'amount', a, 'n', n) order by a desc), '[]') from (select method, sum(amount) a, count(*) n from private.platform_income where currency = 'PEN' group by method) x),
    'payments', (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]') from (
      select i.key, i.at, i.org_id, coalesce(o.name, c.name) as company, o.id is null as deleted, i.plan_id as plan, i.months, i.method, i.amount, i.currency
      from private.platform_income i left join public.organizations o on o.id = i.org_id left join private.closed_accounts c on c.org_id = i.org_id order by i.at desc limit 200) x));
end $$;

-- Igual que antes: a una cuenta cerrada no se le avisa que su plan termina.
create or replace function public.due_notices()
returns jsonb language sql stable security definer set search_path = '' as $$
  with fin as (
    select distinct on (org_id) org_id, status, provider, current_period_end from public.subscriptions
    where status in ('trialing', 'active', 'past_due', 'canceled') order by org_id, current_period_end desc
  ), toca as (
    select f.org_id, f.status, f.current_period_end,
      case when f.current_period_end > now() then 'por_vencer' else 'vencido' end kind
    from fin f
    where f.provider = 'manual' and f.status in ('trialing', 'active')
      and f.current_period_end between now() - interval '3 days' and now() + interval '3 days'
  )
  select coalesce(jsonb_agg(jsonb_build_object('org_id', t.org_id, 'company', o.name, 'kind', t.kind, 'trial', t.status = 'trialing',
    'period_end', t.current_period_end, 'emails', (select jsonb_agg(m.email) from public.memberships m where m.org_id = t.org_id and m.role = 'owner'))), '[]'::jsonb)
  from toca t join public.organizations o on o.id = t.org_id and o.closed_at is null
  where not exists (select 1 from public.billing_notices b where b.org_id = t.org_id and b.kind = t.kind and b.period_end = t.current_period_end)
    and not exists (select 1 from public.payment_reports r where r.org_id = t.org_id and r.status = 'pending')
$$;

-- Igual que antes, sin contar las cerradas y con la lista de cierres por atender.
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.is_platform_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  with pagan as (
    select s.org_id,
      -- Quien pagó el año paga 10 meses y usa 12.
      p.price_usd * case when exists (select 1 from public.payment_reports r where r.org_id = s.org_id and r.plan_id = s.plan_id
        and r.status = 'approved' and r.months = 12 and r.covers_until = s.current_period_end) then 10 / 12.0 else 1 end price_usd, (select count(*) from public.plan_apps a where a.plan_id = p.id) > 1 completo
    from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.status = 'active' and s.current_period_end > now() and exists (select 1 from public.organizations o where o.id = s.org_id and o.closed_at is null)
  ), por_empresa as (
    select org_id, coalesce(max(price_usd) filter (where completo), sum(price_usd)) usd from pagan group by org_id
  ), prueba as (
    select o.id, o.name, max(s.current_period_end) fin from public.organizations o join public.subscriptions s on s.org_id = o.id
    where s.status = 'trialing' and s.current_period_end > now() and o.closed_at is null and not exists (select 1 from por_empresa e where e.org_id = o.id)
    group by o.id, o.name
  ), uso as (
    select org_id, max(created_at) ultimo from (
      select org_id, created_at from public.stock_movements union all select org_id, created_at from public.quotes
      union all select org_id, created_at from public.sales union all select org_id, created_at from public.receivable_payments
    ) x group by org_id
  )
  select jsonb_build_object(
    'mrr', (select round(coalesce(sum(usd), 0), 2) from por_empresa),
    'paying', (select count(*) from por_empresa),
    'trials', (select count(*) from prueba),
    'signups_30d', (select count(*) from public.organizations where created_at > now() - interval '30 days'),
    'active_7d', (select count(*) from uso where ultimo > now() - interval '7 days'),
    'ending', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'ends', p.fin, 'last_use', u.ultimo,
        'email', (select min(email) from public.memberships m where m.org_id = p.id and m.role = 'owner')) order by p.fin), '[]'::jsonb)
      from prueba p left join uso u on u.org_id = p.id where p.fin < now() + interval '7 days'),
    'closures', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'closed_at', o.closed_at) order by o.closed_at), '[]'::jsonb)
      from public.organizations o where o.closed_at is not null),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'company', o.name, 'plan', pl.name, 'months', r.months, 'amount', r.amount,
        'method', r.method, 'reference', r.reference, 'email', r.reported_by_email, 'created_at', r.created_at) order by r.created_at), '[]'::jsonb)
      from public.payment_reports r join public.organizations o on o.id = r.org_id join public.plans pl on pl.id = r.plan_id where r.status = 'pending')
  ) into v;
  return v;
end $$;
