-- DeveloClick Business · Plataforma multiempresa
-- Regla base: RLS activo en todas las tablas, sin privilegios por defecto para
-- `anon`, y permisos concedidos uno a uno.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Supabase concede privilegios amplios por defecto en `public`. Se retiran para
-- que cada tabla y función nueva nazca cerrada.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create type public.org_role as enum ('owner', 'admin', 'employee', 'viewer');
create type public.subscription_status as enum
  ('trialing', 'active', 'past_due', 'canceled', 'expired');

-- ---------------------------------------------------------------- Tablas

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  tax_id text check (char_length(tax_id) <= 20),
  country char(2) not null default 'PE',
  currency char(3) not null default 'PEN' check (currency in ('PEN', 'USD', 'EUR', 'MXN', 'COP', 'CLP')),
  phone text check (char_length(phone) <= 30),
  address text check (char_length(address) <= 200),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.memberships (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null,
  -- Copia para listar el equipo sin exponer auth.users.
  email text not null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) <= 254),
  role public.org_role not null check (role <> 'owner'),
  -- Solo se guarda el hash: leer la tabla no permite usar la invitación.
  token_hash text not null unique,
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invitations_pending_idx
  on public.invitations (org_id, email) where accepted_at is null;

create table public.apps (
  slug text primary key,
  name text not null,
  is_available boolean not null default false
);

create table public.plans (
  id text primary key,
  name text not null,
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  price_pen numeric(10, 2) not null check (price_pen >= 0),
  max_users integer not null check (max_users > 0),
  max_products integer not null check (max_products >= 0),
  is_public boolean not null default true,
  sort_order integer not null default 0
);

create table public.plan_apps (
  plan_id text not null references public.plans (id) on delete cascade,
  app_slug text not null references public.apps (slug) on delete cascade,
  primary key (plan_id, app_slug)
);

-- Una organización puede tener varias: así se vende una app suelta y luego otra.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plan_id text not null references public.plans (id),
  status public.subscription_status not null,
  current_period_end timestamptz not null,
  -- 'manual' mientras se cobra por transferencia; luego 'mercadopago'.
  provider text not null default 'manual',
  provider_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_ref)
);
create index subscriptions_org_idx on public.subscriptions (org_id, status, current_period_end);

create table public.audit_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_org_idx on public.audit_log (org_id, created_at desc);

-- Equipo de DeveloClick. Se administra solo por SQL, nunca desde la app.
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------- Autorización (private)

create function private.role_in(p_org uuid)
returns public.org_role language sql stable security definer set search_path = '' as $$
  select role from public.memberships
  where org_id = p_org and user_id = (select auth.uid())
$$;

create function private.is_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.role_in(p_org) is not null
$$;

create function private.can_manage(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(p_org) in ('owner', 'admin'), false)
$$;

create function private.can_write(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(p_org) in ('owner', 'admin', 'employee'), false)
$$;

create function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;

-- Una suscripción da acceso mientras no venza el periodo. `canceled` conserva
-- lo ya pagado; `past_due` recibe 7 días de gracia.
create function private.live_plans(p_org uuid)
returns setof text language sql stable security definer set search_path = '' as $$
  select plan_id from public.subscriptions
  where org_id = p_org
    and (
      (status in ('trialing', 'active', 'canceled') and current_period_end > now())
      or (status = 'past_due' and current_period_end + interval '7 days' > now())
    )
$$;

create function private.has_app(p_org uuid, p_app text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.plan_apps pa
    join public.apps a on a.slug = pa.app_slug and a.is_available
    where pa.app_slug = p_app
      and pa.plan_id in (select private.live_plans(p_org))
  )
$$;

create function private.max_users(p_org uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(max(max_users), 1) from public.plans
  where id in (select private.live_plans(p_org))
$$;

create function private.max_products(p_org uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(max(max_products), 0) from public.plans
  where id in (select private.live_plans(p_org))
$$;

create function private.log(p_org uuid, p_action text, p_entity text, p_id text, p_data jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (org_id, actor_id, action, entity, entity_id, data)
  values (p_org, (select auth.uid()), p_action, p_entity, p_id, coalesce(p_data, '{}'::jsonb))
$$;

grant execute on function
  private.is_member(uuid), private.can_manage(uuid), private.can_write(uuid),
  private.is_platform_admin(), private.has_app(uuid, text)
to authenticated;

-- ---------------------------------------------------------------- RLS

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.apps enable row level security;
alter table public.plans enable row level security;
alter table public.plan_apps enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_log enable row level security;
alter table public.platform_admins enable row level security;

revoke all on public.organizations, public.memberships, public.invitations, public.apps,
  public.plans, public.plan_apps, public.subscriptions, public.audit_log,
  public.platform_admins from anon, authenticated;

grant select on public.organizations, public.memberships, public.apps, public.plans,
  public.plan_apps, public.subscriptions, public.audit_log to authenticated;
grant select (id, org_id, email, role, expires_at, accepted_at, created_at)
  on public.invitations to authenticated;
grant update (name, tax_id, phone, address) on public.organizations to authenticated;
grant delete on public.invitations to authenticated;

create policy org_select on public.organizations for select to authenticated
  using ((select private.is_platform_admin()) or private.is_member(id));
create policy org_update on public.organizations for update to authenticated
  using (private.can_manage(id)) with check (private.can_manage(id));

create policy member_select on public.memberships for select to authenticated
  using ((select private.is_platform_admin()) or private.is_member(org_id));

create policy invitation_select on public.invitations for select to authenticated
  using (private.can_manage(org_id));
create policy invitation_delete on public.invitations for delete to authenticated
  using (private.can_manage(org_id) and accepted_at is null);

create policy apps_select on public.apps for select to authenticated using (true);
create policy plans_select on public.plans for select to authenticated using (true);
create policy plan_apps_select on public.plan_apps for select to authenticated using (true);

create policy subscription_select on public.subscriptions for select to authenticated
  using ((select private.is_platform_admin()) or private.is_member(org_id));

create policy audit_select on public.audit_log for select to authenticated
  using (private.can_manage(org_id));

-- platform_admins: sin políticas ni privilegios. Solo lo leen funciones privadas.

-- ------------------------------------------------------- Operaciones (RPC)

create function public.create_organization(p_name text, p_country text, p_currency text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_email text;
  v_org uuid;
begin
  if v_user is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  -- Serializa las altas del mismo usuario para que el límite no se salte en paralelo.
  perform pg_advisory_xact_lock(hashtextextended('org:' || v_user::text, 0));
  if (select count(*) from public.organizations where created_by = v_user) >= 3 then
    raise exception 'limite_organizaciones' using errcode = 'P0001';
  end if;
  select lower(email) into v_email from auth.users where id = v_user;

  insert into public.organizations (name, country, currency, created_by)
  values (btrim(p_name), upper(p_country), upper(p_currency), v_user)
  returning id into v_org;

  insert into public.memberships (org_id, user_id, role, email)
  values (v_org, v_user, 'owner', v_email);

  -- Prueba única por usuario: crear otra empresa no reinicia los 14 días.
  if (select count(*) from public.organizations where created_by = v_user) = 1 then
    insert into public.subscriptions (org_id, plan_id, status, current_period_end)
    values (v_org, 'business', 'trialing', now() + interval '14 days');
  end if;

  perform private.log(v_org, 'crear', 'organizacion', v_org::text, jsonb_build_object('nombre', btrim(p_name)));
  return v_org;
end $$;

create function public.create_invitation(p_org uuid, p_email text, p_role public.org_role)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_email text := lower(btrim(p_email));
begin
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if p_role = 'owner' then raise exception 'rol_invalido' using errcode = 'P0001'; end if;
  if p_role = 'admin' and private.role_in(p_org) <> 'owner' then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('miembros:' || p_org::text, 0));
  if exists (select 1 from public.memberships where org_id = p_org and email = v_email) then
    raise exception 'ya_es_miembro' using errcode = 'P0001';
  end if;
  delete from public.invitations where org_id = p_org and email = v_email and accepted_at is null;
  if (select count(*) from public.memberships where org_id = p_org)
     + (select count(*) from public.invitations where org_id = p_org and accepted_at is null and expires_at > now())
     >= private.max_users(p_org) then
    raise exception 'limite_usuarios' using errcode = 'P0001';
  end if;
  insert into public.invitations (org_id, email, role, token_hash, invited_by)
  values (p_org, v_email, p_role, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), auth.uid());
  perform private.log(p_org, 'invitar', 'usuario', v_email, jsonb_build_object('rol', p_role));
  return v_token;
end $$;

create function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invitations;
  v_email text;
begin
  if auth.uid() is null then raise exception 'no_autenticado' using errcode = '42501'; end if;
  select * into v_inv from public.invitations
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and accepted_at is null and expires_at > now()
  for update;
  if not found then raise exception 'invitacion_invalida' using errcode = 'P0001'; end if;
  -- Solo la cuenta con ese correo verificado: reenviar el enlace no da acceso.
  select lower(email) into v_email from auth.users
  where id = auth.uid() and email_confirmed_at is not null;
  if v_email is distinct from v_inv.email then
    raise exception 'correo_distinto' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('miembros:' || v_inv.org_id::text, 0));
  if (select count(*) from public.memberships where org_id = v_inv.org_id) >= private.max_users(v_inv.org_id) then
    raise exception 'limite_usuarios' using errcode = 'P0001';
  end if;
  insert into public.memberships (org_id, user_id, role, email)
  values (v_inv.org_id, auth.uid(), v_inv.role, v_email)
  on conflict do nothing;
  update public.invitations set accepted_at = now() where id = v_inv.id;
  perform private.log(v_inv.org_id, 'aceptar_invitacion', 'usuario', v_email, jsonb_build_object('rol', v_inv.role));
  return v_inv.org_id;
end $$;

-- Cambia el rol, o retira a la persona si p_role es null.
create function public.update_member(p_org uuid, p_user uuid, p_role public.org_role)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_mine public.org_role := private.role_in(p_org);
  v_target public.memberships;
begin
  if v_mine is null or v_mine not in ('owner', 'admin') then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('miembros:' || p_org::text, 0));
  select * into v_target from public.memberships where org_id = p_org and user_id = p_user;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  -- Un administrador no toca a propietarios ni a otros administradores.
  if v_mine = 'admin' and (v_target.role in ('owner', 'admin') or p_role in ('owner', 'admin')) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if v_target.role = 'owner' and p_role is distinct from 'owner'
     and (select count(*) from public.memberships where org_id = p_org and role = 'owner') = 1 then
    raise exception 'ultimo_propietario' using errcode = 'P0001';
  end if;
  if p_role is null then
    delete from public.memberships where org_id = p_org and user_id = p_user;
    perform private.log(p_org, 'retirar', 'usuario', v_target.email, '{}');
  else
    update public.memberships set role = p_role where org_id = p_org and user_id = p_user;
    perform private.log(p_org, 'cambiar_rol', 'usuario', v_target.email,
      jsonb_build_object('antes', v_target.role, 'despues', p_role));
  end if;
end $$;

-- Qué puede usar la organización ahora mismo. La interfaz lo lee de aquí.
create function public.org_access(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'role', private.role_in(p_org),
    'apps', (select coalesce(jsonb_agg(slug order by slug), '[]'::jsonb) from public.apps where private.has_app(p_org, slug)),
    'max_users', private.max_users(p_org),
    'max_products', private.max_products(p_org)
  );
end $$;

create function private.audit_organization() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.log(new.id, 'editar', 'organizacion', new.id::text,
    jsonb_build_object('antes', to_jsonb(old), 'despues', to_jsonb(new)));
  return new;
end $$;
create trigger organizations_audit after update on public.organizations
  for each row when (old.* is distinct from new.*) execute function private.audit_organization();

-- ------------------------------------------------ Suscripciones (equipo interno)

create function public.admin_set_subscription(
  p_org uuid, p_plan text, p_status public.subscription_status, p_until timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.is_platform_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  -- La prueba termina al activar un plan pagado.
  if p_status = 'active' then
    update public.subscriptions set status = 'expired', updated_at = now()
    where org_id = p_org and status = 'trialing';
  end if;
  update public.subscriptions
  set status = p_status, current_period_end = p_until, updated_at = now()
  where id = (select id from public.subscriptions
              where org_id = p_org and plan_id = p_plan and provider = 'manual' and status <> 'expired'
              order by created_at desc limit 1)
  returning id into v_id;
  if v_id is null then
    insert into public.subscriptions (org_id, plan_id, status, current_period_end)
    values (p_org, p_plan, p_status, p_until) returning id into v_id;
  end if;
  perform private.log(p_org, 'suscripcion', 'suscripcion', v_id::text,
    jsonb_build_object('plan', p_plan, 'estado', p_status, 'hasta', p_until));
  return v_id;
end $$;

create function public.am_i_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_platform_admin()
$$;

grant execute on function
  public.create_organization(text, text, text),
  public.create_invitation(uuid, text, public.org_role),
  public.accept_invitation(text),
  public.update_member(uuid, uuid, public.org_role),
  public.org_access(uuid),
  public.admin_set_subscription(uuid, text, public.subscription_status, timestamptz),
  public.am_i_platform_admin()
to authenticated;
revoke execute on function
  public.create_organization(text, text, text),
  public.create_invitation(uuid, text, public.org_role),
  public.accept_invitation(text),
  public.update_member(uuid, uuid, public.org_role),
  public.org_access(uuid),
  public.admin_set_subscription(uuid, text, public.subscription_status, timestamptz),
  public.am_i_platform_admin()
from public, anon;

-- ---------------------------------------------------------------- Catálogo
-- Los importes son hipótesis por validar. Cambiarlos es un UPDATE, no un deploy
-- de lógica; la web pública usa lib/catalogo.ts y un test comprueba que coinciden.

insert into public.apps (slug, name, is_available) values
  ('inventario', 'Inventario', true),
  ('cotizaciones', 'Cotizaciones', false),
  ('ventas', 'Clientes y ventas', false),
  ('cuentas-por-cobrar', 'Cuentas por cobrar', false);

insert into public.plans (id, name, price_usd, price_pen, max_users, max_products, sort_order) values
  ('inventario', 'Una aplicación', 12, 45, 2, 1000, 1),
  ('business', 'Business', 29, 109, 5, 10000, 2),
  ('pro', 'Pro', 79, 289, 20, 50000, 3);

insert into public.plan_apps (plan_id, app_slug) values ('inventario', 'inventario');
insert into public.plan_apps (plan_id, app_slug)
  select p.id, a.slug from public.plans p cross join public.apps a where p.id in ('business', 'pro');
