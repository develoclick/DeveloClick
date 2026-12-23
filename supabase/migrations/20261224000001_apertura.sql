-- Apertura comercial: pagos por Yape o transferencia, avisos de vencimiento y cifras internas.
-- Principio: quien paga solo informa; el plan lo activa el equipo al ver el dinero en su cuenta.

create type public.report_status as enum ('pending', 'approved', 'rejected');

create table public.payment_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plan_id text not null references public.plans (id),
  months integer not null check (months in (1, 3, 6, 12)),
  -- Importe congelado al informar: precio de lista por meses.
  currency char(3) not null default 'PEN',
  amount numeric(10, 2) not null check (amount > 0),
  method text not null check (method in ('yape', 'plin', 'transferencia')),
  reference text not null check (reference ~ '^[A-Z0-9-]{4,40}$'),
  status public.report_status not null default 'pending',
  reason text check (char_length(reason) <= 200),
  reported_by_email text not null,
  covers_until timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index payment_reports_org_idx on public.payment_reports (org_id, created_at desc);
create unique index payment_reports_one_pending_idx on public.payment_reports (org_id) where status = 'pending';
-- La misma operación no puede pagar dos veces, tampoco en otra empresa.
create unique index payment_reports_approved_idx on public.payment_reports (method, reference) where status = 'approved';

alter table public.payment_reports enable row level security;
revoke all on public.payment_reports from anon, authenticated;
grant select on public.payment_reports to authenticated;
create policy payment_reports_select on public.payment_reports for select to authenticated
  using ((select private.is_platform_admin()) or private.can_manage(org_id));

create function public.report_payment(p_org uuid, p_plan text, p_months integer, p_method text, p_reference text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans; v_r public.payment_reports; v_many boolean; v_ref text := upper(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'));
begin
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pagos:' || p_org::text, 0));
  select * into v_plan from public.plans where id = p_plan;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_ref !~ '^[A-Z0-9-]{4,40}$' or p_months is null or p_months not in (1, 3, 6, 12) or p_method is null or p_method not in ('yape', 'plin', 'transferencia') then
    raise exception 'reporte_invalido' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.payment_reports where org_id = p_org and status = 'pending') then
    raise exception 'reporte_pendiente' using errcode = 'P0001';
  end if;
  v_many := (select count(*) from public.plan_apps where plan_id = p_plan) > 1;
  if exists (
    select 1 from public.subscriptions s
    where s.org_id = p_org and s.provider = 'mercadopago' and s.status in ('active', 'past_due')
      and (v_many or s.plan_id = p_plan or (select count(*) from public.plan_apps a where a.plan_id = s.plan_id) > 1)
  ) then raise exception 'ya_suscrito' using errcode = 'P0001'; end if;
  insert into public.payment_reports (org_id, plan_id, months, amount, method, reference, reported_by_email)
  values (p_org, p_plan, p_months, v_plan.price_pen * p_months, p_method, v_ref,
    (select email from public.memberships where org_id = p_org and user_id = auth.uid()))
  returning * into v_r;
  perform private.log(p_org, 'informar_pago', 'suscripcion', v_r.id::text, jsonb_build_object('plan', p_plan, 'meses', p_months, 'importe', v_r.amount));
  return jsonb_build_object('id', v_r.id, 'amount', v_r.amount, 'plan', v_plan.name);
end $$;

-- Aprobar suma los meses al final de lo que ya tenía (también a la prueba): pagar antes no hace perder días.
create function public.review_payment(p_report uuid, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_r public.payment_reports; v_sub uuid; v_from timestamptz; v_until timestamptz; v_reason text := nullif(btrim(p_reason), '');
begin
  if not private.is_platform_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into v_r from public.payment_reports where id = p_report for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_r.status <> 'pending' then raise exception 'reporte_revisado' using errcode = 'P0001'; end if;
  if not p_approve then
    if char_length(coalesce(v_reason, '')) < 3 then raise exception 'falta_motivo' using errcode = 'P0001'; end if;
    update public.payment_reports set status = 'rejected', reason = v_reason, reviewed_at = now() where id = p_report;
    perform private.log(v_r.org_id, 'rechazar_pago', 'suscripcion', p_report::text, jsonb_build_object('motivo', v_reason));
  else
    if exists (select 1 from public.payment_reports where method = v_r.method and reference = v_r.reference and status = 'approved') then
      raise exception 'operacion_repetida' using errcode = 'P0001';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('pagos:' || v_r.org_id::text, 0));
    select greatest(now(), max(current_period_end)) into v_from from public.subscriptions
    where org_id = v_r.org_id and (status = 'trialing' or (provider = 'manual' and plan_id = v_r.plan_id and status in ('active', 'past_due', 'canceled')));
    v_until := coalesce(v_from, now()) + make_interval(months => v_r.months);
    update public.subscriptions set status = 'expired', updated_at = now() where org_id = v_r.org_id and status = 'trialing';
    select id into v_sub from public.subscriptions
    where org_id = v_r.org_id and provider = 'manual' and plan_id = v_r.plan_id and status in ('active', 'past_due', 'canceled')
    order by current_period_end desc limit 1;
    if v_sub is null then
      insert into public.subscriptions (org_id, plan_id, status, current_period_end) values (v_r.org_id, v_r.plan_id, 'active', v_until);
    else
      update public.subscriptions set status = 'active', current_period_end = v_until, updated_at = now() where id = v_sub;
    end if;
    update public.payment_reports set status = 'approved', covers_until = v_until, reviewed_at = now() where id = p_report;
    perform private.log(v_r.org_id, 'cobro', 'suscripcion', p_report::text,
      jsonb_build_object('plan', v_r.plan_id, 'importe', v_r.amount, 'moneda', v_r.currency, 'hasta', v_until));
  end if;
  return jsonb_build_object('email', v_r.reported_by_email, 'company', (select name from public.organizations where id = v_r.org_id), 'until', v_until, 'reason', v_reason);
end $$;

-- ------------------------------------- Avisos de vencimiento (solo el servidor)

create table public.billing_notices (
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('por_vencer', 'vencido')),
  period_end timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (org_id, kind, period_end)
);
alter table public.billing_notices enable row level security;
revoke all on public.billing_notices from anon, authenticated;
grant select, insert, delete on public.billing_notices to service_role;

-- Una fila por propietario. Cuenta el último día de acceso de la empresa, no cada plan por separado.
-- Con Mercado Pago el cobro se renueva solo: no se avisa.
create function public.due_notices()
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
  from toca t join public.organizations o on o.id = t.org_id
  where not exists (select 1 from public.billing_notices b where b.org_id = t.org_id and b.kind = t.kind and b.period_end = t.current_period_end)
    and not exists (select 1 from public.payment_reports r where r.org_id = t.org_id and r.status = 'pending')
$$;

-- ------------------------------------- Cifras internas

-- MRR a precio de lista. Si una empresa tiene un plan completo vigente, no se suman las aplicaciones sueltas.
create function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not private.is_platform_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  with pagan as (
    select s.org_id, p.price_usd, (select count(*) from public.plan_apps a where a.plan_id = p.id) > 1 completo
    from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.status = 'active' and s.current_period_end > now()
  ), por_empresa as (
    select org_id, coalesce(max(price_usd) filter (where completo), sum(price_usd)) usd from pagan group by org_id
  ), prueba as (
    select o.id, o.name, max(s.current_period_end) fin from public.organizations o join public.subscriptions s on s.org_id = o.id
    where s.status = 'trialing' and s.current_period_end > now() and not exists (select 1 from por_empresa e where e.org_id = o.id)
    group by o.id, o.name
  ), uso as (
    select org_id, max(created_at) ultimo from (
      select org_id, created_at from public.stock_movements union all select org_id, created_at from public.quotes
      union all select org_id, created_at from public.sales union all select org_id, created_at from public.receivable_payments
    ) x group by org_id
  )
  select jsonb_build_object(
    'mrr', (select coalesce(sum(usd), 0) from por_empresa),
    'paying', (select count(*) from por_empresa),
    'trials', (select count(*) from prueba),
    'signups_30d', (select count(*) from public.organizations where created_at > now() - interval '30 days'),
    'active_7d', (select count(*) from uso where ultimo > now() - interval '7 days'),
    'ending', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'ends', p.fin, 'last_use', u.ultimo,
        'email', (select min(email) from public.memberships m where m.org_id = p.id and m.role = 'owner')) order by p.fin), '[]'::jsonb)
      from prueba p left join uso u on u.org_id = p.id where p.fin < now() + interval '7 days'),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'company', o.name, 'plan', pl.name, 'months', r.months, 'amount', r.amount,
        'method', r.method, 'reference', r.reference, 'email', r.reported_by_email, 'created_at', r.created_at) order by r.created_at), '[]'::jsonb)
      from public.payment_reports r join public.organizations o on o.id = r.org_id join public.plans pl on pl.id = r.plan_id where r.status = 'pending')
  ) into v;
  return v;
end $$;

revoke execute on function public.report_payment(uuid, text, integer, text, text), public.review_payment(uuid, boolean, text),
  public.due_notices(), public.admin_overview() from public, anon, authenticated;
grant execute on function public.report_payment(uuid, text, integer, text, text), public.review_payment(uuid, boolean, text), public.admin_overview() to authenticated;
grant execute on function public.due_notices() to service_role;
