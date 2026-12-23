-- Cobro de los planes de DeveloClick con Mercado Pago (suscripciones sin plan asociado).
-- Principio: nadie se activa solo. La persona crea la intención de compra y el
-- acceso lo da el servidor, después de consultar el cobro en la API del proveedor.

create type public.checkout_status as enum ('pending', 'authorized', 'canceled');

create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plan_id text not null references public.plans (id),
  -- Precio congelado al contratar: un cobro por otro importe no activa nada.
  currency char(3) not null default 'PEN',
  amount numeric(10, 2) not null check (amount > 0),
  status public.checkout_status not null default 'pending',
  provider_ref text unique,
  init_point text,
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index checkouts_org_idx on public.checkouts (org_id, created_at desc);

create table public.subscription_payments (
  -- La clave única es lo que hace inofensivo un aviso repetido.
  provider_payment_id text primary key,
  checkout_id uuid not null references public.checkouts (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  currency char(3) not null,
  amount numeric(10, 2) not null,
  -- Falso: el importe no coincide con lo contratado. Se guarda para revisarlo.
  applied boolean not null,
  paid_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index subscription_payments_org_idx on public.subscription_payments (org_id, paid_at desc);

alter table public.checkouts enable row level security;
alter table public.subscription_payments enable row level security;
revoke all on public.checkouts, public.subscription_payments from anon, authenticated;
grant select on public.checkouts, public.subscription_payments to authenticated;
grant select on public.checkouts to service_role;
create policy checkouts_select on public.checkouts for select to authenticated using (private.can_manage(org_id));
create policy subscription_payments_select on public.subscription_payments for select to authenticated
  using ((select private.is_platform_admin()) or private.can_manage(org_id));

-- Devuelve la intención vigente si ya había una igual sin pagar: así no se crean dos cobros.
create function public.start_checkout(p_org uuid, p_plan text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans; v_c public.checkouts; v_many boolean;
begin
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pagos:' || p_org::text, 0));
  select * into v_plan from public.plans where id = p_plan;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  v_many := (select count(*) from public.plan_apps where plan_id = p_plan) > 1;
  -- Se pueden sumar aplicaciones sueltas, pero no pagar dos veces lo mismo.
  if exists (
    select 1 from public.subscriptions s
    where s.org_id = p_org and s.provider = 'mercadopago' and s.status in ('active', 'past_due')
      and (v_many or s.plan_id = p_plan or (select count(*) from public.plan_apps a where a.plan_id = s.plan_id) > 1)
  ) then raise exception 'ya_suscrito' using errcode = 'P0001'; end if;

  select * into v_c from public.checkouts where org_id = p_org and plan_id = p_plan and status = 'pending' and amount = v_plan.price_pen
    and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if not found then
    insert into public.checkouts (org_id, plan_id, amount, created_by_email)
    values (p_org, p_plan, v_plan.price_pen, (select email from public.memberships where org_id = p_org and user_id = auth.uid()))
    returning * into v_c;
  end if;
  return jsonb_build_object('id', v_c.id, 'amount', v_c.amount, 'currency', v_c.currency, 'plan', v_plan.name, 'init_point', v_c.init_point);
end $$;

-- ------------------------------------- Solo el servidor (service_role)

create function public.attach_checkout(p_checkout uuid, p_ref text, p_init_point text)
returns void language sql security definer set search_path = '' as $$
  update public.checkouts set provider_ref = p_ref, init_point = p_init_point, updated_at = now()
  where id = p_checkout and provider_ref is null
$$;

-- Aplica un cobro aprobado. Devuelve 'aplicado', 'repetido', 'desconocido' o 'no_coincide'.
create function public.apply_subscription_payment(p_ref text, p_payment text, p_amount numeric, p_currency text, p_paid_at timestamptz)
returns text language plpgsql security definer set search_path = '' as $$
declare v_c public.checkouts; v_ok boolean; v_until timestamptz;
begin
  select * into v_c from public.checkouts where provider_ref = p_ref for update;
  if not found then return 'desconocido'; end if;
  v_ok := p_amount = v_c.amount and upper(p_currency) = v_c.currency;
  insert into public.subscription_payments (provider_payment_id, checkout_id, org_id, currency, amount, applied, paid_at)
  values (p_payment, v_c.id, v_c.org_id, upper(p_currency), p_amount, v_ok, p_paid_at)
  on conflict do nothing;
  if not found then return 'repetido'; end if;
  if not v_ok then return 'no_coincide'; end if;

  -- Tres días de margen: el cobro del mes siguiente puede tardar en avisarse.
  v_until := p_paid_at + interval '1 month' + interval '3 days';
  update public.subscriptions set status = 'expired', updated_at = now() where org_id = v_c.org_id and status = 'trialing';
  insert into public.subscriptions as s (org_id, plan_id, status, current_period_end, provider, provider_ref)
  values (v_c.org_id, v_c.plan_id, case when v_c.status = 'canceled' then 'canceled' else 'active' end::public.subscription_status, v_until, 'mercadopago', p_ref)
  on conflict (provider, provider_ref) do update set
    status = case when s.status = 'canceled' then s.status else 'active' end,
    current_period_end = greatest(s.current_period_end, excluded.current_period_end), updated_at = now();
  update public.checkouts set status = 'authorized', updated_at = now() where id = v_c.id and status = 'pending';
  perform private.log(v_c.org_id, 'cobro', 'suscripcion', p_payment, jsonb_build_object('plan', v_c.plan_id, 'importe', p_amount, 'moneda', v_c.currency, 'hasta', v_until));
  return 'aplicado';
end $$;

-- p_status: 'past_due' si el cobro falló, 'canceled' si se dio de baja, 'authorized' si se registró el medio de pago.
create function public.sync_subscription(p_ref text, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if p_status = 'authorized' then
    update public.checkouts set status = 'authorized', updated_at = now() where provider_ref = p_ref and status = 'pending';
    return;
  end if;
  if p_status = 'canceled' then
    update public.checkouts set status = 'canceled', updated_at = now() where provider_ref = p_ref and status <> 'canceled';
    update public.subscriptions set status = 'canceled', updated_at = now()
    where provider = 'mercadopago' and provider_ref = p_ref and status in ('active', 'past_due') returning org_id into v_org;
  elsif p_status = 'past_due' then
    update public.subscriptions set status = 'past_due', updated_at = now()
    where provider = 'mercadopago' and provider_ref = p_ref and status = 'active' returning org_id into v_org;
  else raise exception 'estado_invalido' using errcode = 'P0001';
  end if;
  if v_org is not null then
    perform private.log(v_org, 'suscripcion', 'suscripcion', p_ref, jsonb_build_object('estado', p_status));
  end if;
end $$;

revoke execute on function public.start_checkout(uuid, text), public.attach_checkout(uuid, text, text),
  public.apply_subscription_payment(text, text, numeric, text, timestamptz), public.sync_subscription(text, text) from public, anon, authenticated;
grant execute on function public.start_checkout(uuid, text) to authenticated;
grant execute on function public.attach_checkout(uuid, text, text),
  public.apply_subscription_payment(text, text, numeric, text, timestamptz), public.sync_subscription(text, text) to service_role;
