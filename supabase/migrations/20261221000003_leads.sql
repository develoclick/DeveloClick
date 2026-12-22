-- Captación comercial de DeveloClick (CRM interno mínimo).
-- Sin org_id: son datos de DeveloClick, no de sus clientes.

create type public.lead_status as enum
  ('nuevo', 'contactado', 'demo', 'propuesta', 'ganado', 'perdido');

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  company text check (char_length(company) <= 120),
  sector text check (char_length(sector) <= 60),
  app_interest text check (char_length(app_interest) <= 60),
  message text check (char_length(message) <= 2000),
  source text check (char_length(source) <= 120),
  landing text check (char_length(landing) <= 300),
  status public.lead_status not null default 'nuevo',
  next_action text check (char_length(next_action) <= 200),
  next_action_on date,
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_status_idx on public.leads (status, created_at desc);

alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;
grant select on public.leads to authenticated;
grant update (status, next_action, next_action_on, notes, updated_at) on public.leads to authenticated;

create policy leads_select on public.leads for select to authenticated
  using ((select private.is_platform_admin()));
create policy leads_update on public.leads for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));

-- El formulario público entra solo por aquí, desde el servidor y con la clave
-- de servicio. `anon` no puede escribir: nadie llena la tabla saltándose la web.
grant select, insert on public.leads to service_role;
