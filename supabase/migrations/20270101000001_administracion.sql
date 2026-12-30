-- Tablero interno de DeveloClick: empresas, equipo, planes, uso, operaciones e ingresos.
--
-- Muestra QUÉ se hizo, QUIÉN y CUÁNDO. Nunca el contenido: ni productos, ni clientes,
-- ni importes, ni números de documento de las empresas. Los únicos importes son
-- los que las empresas pagan a DeveloClick.

create index audit_log_created_idx on public.audit_log (created_at desc);

-- Una sola lista de operaciones. Se suman las que no pasan por el historial de la empresa.
create view private.platform_events as
with e as (
  select 'a' || id as key, created_at as at, org_id, actor_id, null::text as email, action, entity from public.audit_log
  union all
  select 'c' || id, created_at, org_id, created_by, created_by_email, 'crear', 'cotizacion' from public.quotes
  union all
  -- Una venta o compra mueve stock en la misma transacción, con la misma hora: no se cuenta dos veces.
  select 'm' || m.id, m.created_at, m.org_id, m.created_by, m.created_by_email, 'registrar', 'movimiento' from public.stock_movements m
  where m.type <> 'initial' and not exists (select 1 from public.audit_log a where a.org_id = m.org_id and a.created_at = m.created_at)
  union all
  select 'k' || id, created_at, org_id, null, created_by_email, 'anotar', 'movimiento de caja' from public.cash_movements
  union all
  select 'g' || id, created_at, org_id, null, created_by_email, 'anotar', 'gestion' from public.receivable_notes
)
select e.key, e.at, e.org_id, coalesce(e.email, u.email::text) as email, e.action, e.entity,
  case
    when e.entity in ('venta', 'comprobante externo') then 'ventas'
    when e.entity in ('cotizacion', 'cotizaciones') then 'cotizaciones'
    when e.entity in ('producto', 'presentaciones', 'movimiento') then 'inventario'
    when e.entity = 'compra' then 'compras'
    when e.entity in ('caja', 'movimiento de caja') then 'caja'
    when e.entity in ('deuda', 'cuenta', 'gestion') then 'cobranzas'
    when e.entity in ('link_de_pago', 'cuenta_de_cobro') then 'links'
    when e.entity in ('comprobante', 'facturacion') then 'comprobantes'
    when e.entity = 'usuario' then 'equipo'
    when e.entity = 'organizacion' then 'empresa'
    when e.entity = 'suscripcion' then 'plan'
    else 'otros'
  end as area
from e left join auth.users u on u.id = e.actor_id;

-- Uso real: lo que hace una persona en su empresa. Ni registrarse, ni los planes, ni lo automático cuentan.
create view private.platform_usage as
select * from private.platform_events where area <> 'plan' and email is not null and not (action = 'crear' and entity = 'organizacion');

create view private.company_status as
select o.id as org_id, s.plan_id, s.provider, s.current_period_end as ends,
  case when s.id is null then 'sin_plan' when not s.live then 'vencido' when s.status = 'active' then 'activo'
    when s.status = 'trialing' then 'prueba' when s.status = 'past_due' then 'pendiente' else 'cancelado' end as stage
from public.organizations o
left join lateral (
  select x.*, (x.status in ('trialing', 'active', 'canceled') and x.current_period_end > now())
    or (x.status = 'past_due' and x.current_period_end + interval '7 days' > now()) as live
  from public.subscriptions x where x.org_id = o.id
  order by 9 desc, x.status = 'active' desc, x.current_period_end desc limit 1
) s on true;

-- Lo que DeveloClick cobró de verdad: en línea y confirmado a mano.
create view private.platform_income as
select 'o' || provider_payment_id as key, p.org_id, p.paid_at as at, p.amount, p.currency::text as currency, 'mercadopago' as method, c.plan_id, 1 as months
from public.subscription_payments p join public.checkouts c on c.id = p.checkout_id where p.applied
union all
select 'r' || id, org_id, coalesce(reviewed_at, created_at), amount, currency::text, method, plan_id, months
from public.payment_reports where status = 'approved';

revoke all on private.platform_events, private.platform_usage, private.company_status, private.platform_income from public, anon, authenticated;

create function private.assert_platform_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
end $$;
revoke execute on function private.assert_platform_admin() from public;

create function public.admin_dashboard(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; v_days integer := least(greatest(coalesce(p_days, 30), 7), 90);
  v_today date := (now() at time zone 'America/Lima')::date; v_from timestamptz; v_prev timestamptz;
begin
  perform private.assert_platform_admin();
  v_from := (v_today - v_days + 1)::timestamp at time zone 'America/Lima';
  v_prev := (v_today - 2 * v_days + 1)::timestamp at time zone 'America/Lima';
  with uso as materialized (
    select org_id, at, email, area, (at at time zone 'America/Lima')::date as d from private.platform_usage where at >= v_prev
  ), ahora as (select * from uso where at >= v_from), antes as (select * from uso where at < v_from),
  ultimo as (select org_id, max(at) as at from private.platform_usage group by org_id),
  empresas as (
    select o.id, o.name, o.created_at, c.stage, c.plan_id, c.ends, l.at as last_use from public.organizations o
    join private.company_status c on c.org_id = o.id left join ultimo l on l.org_id = o.id
  )
  select jsonb_build_object(
    'days', v_days,
    'companies', (select count(*) from empresas),
    'users', (select count(distinct user_id) from public.memberships),
    'seats', (select count(*) from public.memberships),
    'invites', (select count(*) from public.invitations where accepted_at is null and expires_at > now()),
    'ops', (select count(*) from ahora), 'ops_prev', (select count(*) from antes),
    'active', (select count(distinct org_id) from ahora), 'active_prev', (select count(distinct org_id) from antes),
    'active_users', (select count(distinct lower(email)) from ahora), 'active_users_prev', (select count(distinct lower(email)) from antes),
    'signups', (select count(*) from empresas where created_at >= v_from),
    'signups_prev', (select count(*) from empresas where created_at >= v_prev and created_at < v_from),
    'stages', (select coalesce(jsonb_object_agg(stage, n), '{}') from (select stage, count(*) n from empresas group by stage) x),
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('plan', plan_id, 'active', a, 'trial', t) order by a desc, t desc, plan_id), '[]') from (
      select plan_id, count(*) filter (where stage in ('activo', 'pendiente', 'cancelado')) a, count(*) filter (where stage = 'prueba') t
      from empresas where stage in ('activo', 'pendiente', 'cancelado', 'prueba') group by plan_id) x),
    'daily', (select jsonb_agg(jsonb_build_object('d', g.d, 'ops', coalesce(u.n, 0), 'companies', coalesce(u.c, 0), 'signups', (select count(*) from empresas e where (e.created_at at time zone 'America/Lima')::date = g.d)) order by g.d)
      from (select v_today - i as d from generate_series(0, v_days - 1) i) g left join (select d, count(*) n, count(distinct org_id) c from ahora group by d) u on u.d = g.d),
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('area', area, 'ops', n, 'companies', c) order by n desc, area), '[]') from (select area, count(*) n, count(distinct org_id) c from ahora group by area) x),
    'top', (select coalesce(jsonb_agg(to_jsonb(x) order by x.ops desc, x.name), '[]') from (
      select e.id, e.name, count(*) ops, count(distinct lower(a.email)) users from ahora a join empresas e on e.id = a.org_id group by e.id, e.name order by 3 desc, 2 limit 8) x),
    'idle', (select coalesce(jsonb_agg(to_jsonb(x) order by x.last_use nulls first), '[]') from (
      select id, name, stage, last_use from empresas where stage in ('activo', 'prueba', 'pendiente') and created_at < now() - interval '2 days'
        and coalesce(last_use, '-infinity') < now() - interval '7 days' order by last_use nulls first limit 10) x),
    'funnel', jsonb_build_object(
      'created', (select count(*) from empresas),
      'loaded', (select count(*) from empresas e where exists (select 1 from public.products p where p.org_id = e.id)),
      'sold', (select count(*) from empresas e where exists (select 1 from public.sales s where s.org_id = e.id) or exists (select 1 from public.quotes q where q.org_id = e.id)),
      'paid', (select count(*) from empresas e where exists (select 1 from private.platform_income i where i.org_id = e.id))),
    'leads', jsonb_build_object(
      'period', (select count(*) from public.leads where created_at >= v_from), 'prev', (select count(*) from public.leads where created_at >= v_prev and created_at < v_from),
      'status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.leads group by status) x))
  ) into v;
  return v;
end $$;

create function public.admin_companies()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return (
    with uso as (
      select org_id, max(at) last_use, count(*) filter (where at > now() - interval '30 days') ops, count(distinct lower(email)) filter (where at > now() - interval '30 days') users,
        coalesce(array_agg(distinct area) filter (where at > now() - interval '30 days' and area not in ('equipo', 'empresa', 'otros')), '{}') areas
      from private.platform_usage group by org_id
    ), equipo as (
      select org_id, count(*) n, min(email) filter (where role = 'owner') owner,
        jsonb_build_object('owner', count(*) filter (where role = 'owner'), 'admin', count(*) filter (where role = 'admin'), 'employee', count(*) filter (where role = 'employee'), 'viewer', count(*) filter (where role = 'viewer')) roles,
        bool_or(role = 'owner' and exists (select 1 from public.platform_admins a where a.user_id = m.user_id)) own
      from public.memberships m group by org_id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'name', o.name, 'country', o.country, 'created_at', o.created_at, 'owner', e.owner, 'own', coalesce(e.own, false),
      'members', coalesce(e.n, 0), 'roles', e.roles, 'max_users', private.max_users(o.id),
      'products', (select count(*) from public.products p where p.org_id = o.id and p.archived_at is null), 'max_products', private.max_products(o.id),
      'stage', c.stage, 'plan', c.plan_id, 'ends', c.ends, 'provider', c.provider,
      'paid', (select coalesce(sum(i.amount), 0) from private.platform_income i where i.org_id = o.id and i.currency = 'PEN'),
      'ops', coalesce(u.ops, 0), 'users', coalesce(u.users, 0), 'areas', coalesce(u.areas, '{}'), 'last_use', u.last_use
    ) order by o.created_at desc), '[]')
    from public.organizations o join private.company_status c on c.org_id = o.id
    left join equipo e on e.org_id = o.id left join uso u on u.org_id = o.id);
end $$;

create function public.admin_company(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; v_today date := (now() at time zone 'America/Lima')::date;
begin
  perform private.assert_platform_admin();
  with uso as materialized (select at, email, area, (at at time zone 'America/Lima')::date d from private.platform_usage where org_id = p_org)
  select jsonb_build_object(
    'id', o.id, 'name', o.name, 'tax_id', o.tax_id, 'phone', o.phone, 'country', o.country, 'created_at', o.created_at,
    'stage', c.stage, 'plan', c.plan_id, 'ends', c.ends, 'provider', c.provider,
    'max_users', private.max_users(p_org), 'max_products', private.max_products(p_org),
    'products', (select count(*) from public.products p where p.org_id = p_org and p.archived_at is null),
    'invites', (select count(*) from public.invitations i where i.org_id = p_org and i.accepted_at is null and i.expires_at > now()),
    'ops', (select count(*) from uso), 'last_use', (select max(at) from uso),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('email', m.email, 'role', m.role, 'since', m.created_at,
        'ops', (select count(*) from uso u where lower(u.email) = lower(m.email) and u.at > now() - interval '30 days'),
        'last_use', (select max(u.at) from uso u where lower(u.email) = lower(m.email))) order by m.role, m.created_at), '[]')
      from public.memberships m where m.org_id = p_org),
    'daily', (select jsonb_agg(jsonb_build_object('d', v_today - i, 'ops', (select count(*) from uso u where u.d = v_today - i)) order by i desc) from generate_series(0, 29) i),
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('area', area, 'ops', n, 'last_use', ult) order by n desc, area), '[]') from (select area, count(*) n, max(at) ult from uso group by area) x),
    'subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'plan', s.plan_id, 'status', s.status, 'ends', s.current_period_end, 'provider', s.provider, 'created_at', s.created_at) order by s.created_at desc), '[]')
      from public.subscriptions s where s.org_id = p_org),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('key', i.key, 'at', i.at, 'amount', i.amount, 'currency', i.currency, 'method', i.method, 'plan', i.plan_id, 'months', i.months) order by i.at desc), '[]')
      from private.platform_income i where i.org_id = p_org)
  ) into v from public.organizations o join private.company_status c on c.org_id = o.id where o.id = p_org;
  return v;
end $$;

-- Registro de operaciones. Devuelve una fila más que la página, para saber si hay otra.
create function public.admin_events(p_org uuid default null, p_area text default null, p_email text default null, p_from date default null, p_to date default null, p_page integer default 1, p_size integer default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_size integer := least(greatest(coalesce(p_size, 50), 1), 5000);
begin
  perform private.assert_platform_admin();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc, x.key desc), '[]') from (
    select e.key, e.at, e.org_id, o.name as company, e.email, e.area, e.action, e.entity
    from private.platform_events e join public.organizations o on o.id = e.org_id
    where (p_org is null or e.org_id = p_org) and (p_area is null or e.area = p_area)
      and (nullif(btrim(p_email), '') is null or strpos(lower(e.email), lower(btrim(p_email))) > 0)
      and (p_from is null or e.at >= p_from::timestamp at time zone 'America/Lima')
      and (p_to is null or e.at < (p_to + 1)::timestamp at time zone 'America/Lima')
    order by e.at desc, e.key desc limit v_size + 1 offset v_size * (least(greatest(coalesce(p_page, 1), 1), 1000) - 1)) x);
end $$;

create function public.admin_income()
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
      select i.key, i.at, i.org_id, o.name as company, i.plan_id as plan, i.months, i.method, i.amount, i.currency
      from private.platform_income i join public.organizations o on o.id = i.org_id order by i.at desc limit 200) x));
end $$;

revoke execute on function public.admin_dashboard(integer), public.admin_companies(), public.admin_company(uuid),
  public.admin_events(uuid, text, text, date, date, integer, integer), public.admin_income() from public, anon;
grant execute on function public.admin_dashboard(integer), public.admin_companies(), public.admin_company(uuid),
  public.admin_events(uuid, text, text, date, date, integer, integer), public.admin_income() to authenticated;
