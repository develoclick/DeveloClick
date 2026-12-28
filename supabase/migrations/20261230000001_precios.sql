-- Precios: dos planes con todas las aplicaciones y pago anual (10 meses por 12).
-- Los planes anteriores no se borran: puede haber historial que los use. Solo dejan de venderse.

insert into public.plans (id, name, price_usd, price_pen, max_users, max_products, is_public, sort_order)
values ('basico', 'Básico', 12, 45, 2, 1000, true, 1);
insert into public.plan_apps (plan_id, app_slug) select 'basico', slug from public.apps;
update public.plans set name = 'Negocio' where id = 'business';
-- Pro se cotiza y lo activa el equipo; «Una aplicación» se retira.
update public.plans set is_public = false where id not in ('basico', 'business');

create or replace function public.start_checkout(p_org uuid, p_plan text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans; v_c public.checkouts; v_many boolean;
begin
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pagos:' || p_org::text, 0));
  select * into v_plan from public.plans where id = p_plan and is_public;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  v_many := (select count(*) from public.plan_apps where plan_id = p_plan) > 1;
  -- Se pueden sumar aplicaciones sueltas, pero no pagar dos veces lo mismo.
  if exists (
    select 1 from public.subscriptions s
    where s.org_id = p_org and s.provider = 'mercadopago' and s.status in ('active', 'past_due')
      and (v_many or s.plan_id = p_plan or (select count(*) from public.plan_apps a where a.plan_id = s.plan_id) > 1)
  ) then raise exception 'ya_suscrito' using errcode = 'P0001'; end if;
  -- Quien ya pagó por adelantado (un año, por ejemplo) no paga otra vez hasta la última semana.
  if exists (
    select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.org_id = p_org and s.provider = 'manual' and s.status = 'active' and s.current_period_end > now() + interval '7 days'
      and p.price_pen >= v_plan.price_pen and (select count(*) from public.plan_apps a where a.plan_id = p.id) > 1
  ) then raise exception 'plan_pagado' using errcode = 'P0001'; end if;

  select * into v_c from public.checkouts where org_id = p_org and plan_id = p_plan and status = 'pending' and amount = v_plan.price_pen
    and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if not found then
    insert into public.checkouts (org_id, plan_id, amount, created_by_email)
    values (p_org, p_plan, v_plan.price_pen, (select email from public.memberships where org_id = p_org and user_id = auth.uid()))
    returning * into v_c;
  end if;
  return jsonb_build_object('id', v_c.id, 'amount', v_c.amount, 'currency', v_c.currency, 'plan', v_plan.name, 'init_point', v_c.init_point);
end $$;

-- El año se paga por Yape o transferencia: cuesta 10 meses y no se renueva solo.
create or replace function public.report_payment(p_org uuid, p_plan text, p_months integer, p_method text, p_reference text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans; v_r public.payment_reports; v_many boolean; v_ref text := upper(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'));
begin
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pagos:' || p_org::text, 0));
  select * into v_plan from public.plans where id = p_plan and is_public;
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
  values (p_org, p_plan, p_months, v_plan.price_pen * case when p_months = 12 then 10 else p_months end, p_method, v_ref,
    (select email from public.memberships where org_id = p_org and user_id = auth.uid()))
  returning * into v_r;
  perform private.log(p_org, 'informar_pago', 'suscripcion', v_r.id::text, jsonb_build_object('plan', p_plan, 'meses', p_months, 'importe', v_r.amount));
  return jsonb_build_object('id', v_r.id, 'amount', v_r.amount, 'plan', v_plan.name);
end $$;

create or replace function public.review_payment(p_report uuid, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_r public.payment_reports; v_sub uuid; v_from timestamptz; v_price numeric; v_credit interval; v_until timestamptz; v_reason text := nullif(btrim(p_reason), '');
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
    select price_pen into v_price from public.plans where id = v_r.plan_id;
    -- Lo pagado de un plan igual o mayor (y la prueba) se usa antes; lo nuevo empieza después.
    select greatest(now(), max(s.current_period_end)) into v_from
    from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.org_id = v_r.org_id and s.status <> 'expired' and (s.status = 'trialing' or p.price_pen >= v_price);
    -- Al subir de plan, los días sin usar del menor se convierten según la diferencia de precio.
    select sum((s.current_period_end - v_from) * (p.price_pen / v_price)::float8) into v_credit
    from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.org_id = v_r.org_id and s.current_period_end > v_from and p.price_pen < v_price
      and (s.status = 'canceled' or (s.status = 'active' and s.provider = 'manual'));
    v_until := coalesce(v_from, now()) + make_interval(months => v_r.months) + coalesce(v_credit, interval '0');
    update public.subscriptions s set status = 'expired', updated_at = now() from public.plans p
    where p.id = s.plan_id and s.org_id = v_r.org_id and p.price_pen < v_price
      and (s.status = 'canceled' or (s.status in ('active', 'past_due') and s.provider = 'manual'));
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
    'mrr', (select round(coalesce(sum(usd), 0), 2) from por_empresa),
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
