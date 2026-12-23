-- Comprobantes electrónicos de Perú, emitidos con la cuenta de Nubefact de cada empresa.
-- Principios: el número se reserva antes de llamar al proveedor y un reintento usa
-- el mismo; el resultado lo escribe solo el servidor con lo que respondió Nubefact.

create type public.document_status as enum ('pending', 'sent', 'accepted', 'rejected', 'error', 'voiding', 'voided', 'discarded');

create table public.invoice_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  -- Cifrados por el servidor (AES-256-GCM). Ningún usuario puede leerlos, tampoco el dueño.
  route_cipher text not null,
  token_cipher text not null,
  -- Lo declara la empresa: una cuenta DEMO de Nubefact no emite ante SUNAT.
  is_demo boolean not null default true,
  -- 8 exonerado, 9 inafecto: qué significa vender con impuesto 0.
  zero_tax_code smallint not null default 8 check (zero_tax_code in (8, 9)),
  updated_at timestamptz not null default now()
);

-- type: 1 factura, 2 boleta, 3 nota de crédito. base: el tipo de comprobante que modifica la nota.
create table public.invoice_series (
  org_id uuid not null references public.organizations (id) on delete cascade,
  type smallint not null check (type in (1, 2, 3)),
  base smallint not null check (base in (1, 2)),
  series text not null check (series ~ (case base when 1 then '^F[A-Z0-9]{3}$' else '^B[A-Z0-9]{3}$' end)),
  next_number integer not null default 1 check (next_number between 1 and 99999999),
  primary key (org_id, type, base),
  check (type = 3 or type = base)
);

create table public.electronic_documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  sale_id uuid not null,
  -- El comprobante que modifica una nota de crédito.
  ref_id uuid,
  type smallint not null check (type in (1, 2, 3)),
  series text not null,
  number integer not null,
  is_demo boolean not null,
  status public.document_status not null default 'pending',
  issued_on date not null,
  currency char(3) not null,
  total numeric(16, 2) not null,
  reason text check (char_length(reason) <= 100),
  message text,
  link text, pdf_url text, xml_url text, cdr_url text,
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, sale_id) references public.sales (org_id, id),
  foreign key (org_id, ref_id) references public.electronic_documents (org_id, id),
  check ((type = 3) = (ref_id is not null))
);
create unique index documents_number_idx on public.electronic_documents (org_id, type, series, number, is_demo) where status <> 'discarded';
-- Una venta tiene un solo comprobante vigente; los de prueba no cuentan.
create unique index documents_sale_idx on public.electronic_documents (org_id, sale_id, is_demo) where type <> 3 and status not in ('rejected', 'voided', 'discarded');
create unique index documents_ref_idx on public.electronic_documents (org_id, ref_id) where type = 3 and status not in ('rejected', 'voided', 'discarded');
create index documents_list_idx on public.electronic_documents (org_id, created_at desc);

alter table public.invoice_settings enable row level security;
alter table public.invoice_series enable row level security;
alter table public.electronic_documents enable row level security;
revoke all on public.invoice_settings, public.invoice_series, public.electronic_documents from anon, authenticated;
grant select (org_id, is_demo, zero_tax_code, updated_at) on public.invoice_settings to authenticated;
grant select on public.invoice_series, public.electronic_documents to authenticated;
grant select on public.invoice_settings to service_role;
create policy invoice_settings_select on public.invoice_settings for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));
create policy invoice_series_select on public.invoice_series for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));
create policy documents_select on public.electronic_documents for select to authenticated
  using (private.is_member(org_id) and private.has_app(org_id, 'ventas'));

-- p_data: is_demo, zero_tax_code, series: [{type, base, series, next_number}].
-- Sin route/token se conservan los guardados.
create function public.save_invoice_settings(p_org uuid, p_data jsonb, p_route_cipher text, p_token_cipher text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_app_write(p_org, 'ventas');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if (select country from public.organizations where id = p_org) <> 'PE' then raise exception 'solo_peru' using errcode = 'P0001'; end if;
  if p_route_cipher is null or p_token_cipher is null then
    update public.invoice_settings set is_demo = (p_data ->> 'is_demo')::boolean, zero_tax_code = (p_data ->> 'zero_tax_code')::smallint, updated_at = now()
    where org_id = p_org;
    if not found then raise exception 'faltan_credenciales' using errcode = 'P0001'; end if;
  else
    insert into public.invoice_settings as s (org_id, route_cipher, token_cipher, is_demo, zero_tax_code)
    values (p_org, p_route_cipher, p_token_cipher, (p_data ->> 'is_demo')::boolean, (p_data ->> 'zero_tax_code')::smallint)
    on conflict (org_id) do update set route_cipher = excluded.route_cipher, token_cipher = excluded.token_cipher,
      is_demo = excluded.is_demo, zero_tax_code = excluded.zero_tax_code, updated_at = now();
  end if;
  insert into public.invoice_series as s (org_id, type, base, series, next_number)
  select p_org, (x ->> 'type')::smallint, (x ->> 'base')::smallint, x ->> 'series', (x ->> 'next_number')::integer
  from jsonb_array_elements(p_data -> 'series') x
  on conflict (org_id, type, base) do update set series = excluded.series, next_number = excluded.next_number;
  -- Nunca se registran la ruta ni el token.
  perform private.log(p_org, 'configurar', 'facturacion', null, p_data || jsonb_build_object('credenciales_nuevas', p_token_cipher is not null));
end $$;

-- Reserva serie y número. Si ya había un comprobante sin terminar, devuelve ese.
create function public.reserve_document(p_org uuid, p_sale uuid, p_type smallint, p_reason text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_s public.sales; v_set public.invoice_settings; v_ref public.electronic_documents; v_id uuid; v_series public.invoice_series; v_base smallint := p_type;
begin
  perform private.assert_app_write(p_org, 'ventas');
  select * into v_set from public.invoice_settings where org_id = p_org;
  if not found then raise exception 'facturacion_sin_configurar' using errcode = 'P0001'; end if;
  select * into v_s from public.sales where id = p_sale and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_s.status = 'voided' then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  if v_s.currency <> 'PEN' then raise exception 'comprobante_solo_soles' using errcode = 'P0001'; end if;
  if v_s.total <= 0 then raise exception 'comprobante_en_cero' using errcode = 'P0001'; end if;

  select * into v_ref from public.electronic_documents where org_id = p_org and sale_id = p_sale and type <> 3
    and is_demo = v_set.is_demo and status not in ('rejected', 'voided', 'discarded');
  if p_type = 3 then
    if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
    if v_ref.id is null or v_ref.status not in ('sent', 'accepted') then raise exception 'comprobante_no_emitido' using errcode = 'P0001'; end if;
    v_base := v_ref.type;
    select id into v_id from public.electronic_documents where org_id = p_org and ref_id = v_ref.id and status not in ('rejected', 'voided', 'discarded');
    if found then return v_id; end if;
  elsif v_ref.id is not null then
    if v_ref.type <> p_type then raise exception 'comprobante_ya_existe' using errcode = 'P0001'; end if;
    return v_ref.id;
  end if;

  update public.invoice_series set next_number = next_number + 1 where org_id = p_org and type = p_type and base = v_base returning * into v_series;
  if not found then raise exception 'facturacion_sin_configurar' using errcode = 'P0001'; end if;
  begin
    insert into public.electronic_documents (org_id, sale_id, ref_id, type, series, number, is_demo, issued_on, currency, total, reason, created_by_email)
    values (p_org, p_sale, case when p_type = 3 then v_ref.id end, p_type, v_series.series, v_series.next_number - 1, v_set.is_demo,
      private.org_today(p_org), v_s.currency, v_s.total, nullif(btrim(p_reason), ''), private.my_email(p_org))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'numero_repetido' using errcode = 'P0001';
  end;
  perform private.log(p_org, 'reservar', 'comprobante', v_id::text, jsonb_build_object('nombre', v_series.series || '-' || (v_series.next_number - 1)));
  return v_id;
end $$;

-- Solo lo que Nubefact rechazó sin registrar. Si era el último número, se reutiliza.
create function public.discard_document(p_org uuid, p_document uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_d public.electronic_documents;
begin
  perform private.assert_app_write(p_org, 'ventas');
  if not private.can_manage(p_org) then raise exception 'sin_permiso' using errcode = '42501'; end if;
  select * into v_d from public.electronic_documents where id = p_document and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_d.status <> 'error' then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  update public.electronic_documents set status = 'discarded', updated_at = now() where id = p_document;
  update public.invoice_series set next_number = v_d.number where org_id = p_org and type = v_d.type and series = v_d.series and next_number = v_d.number + 1;
  perform private.log(p_org, 'descartar', 'comprobante', p_document::text, jsonb_build_object('nombre', v_d.series || '-' || v_d.number));
end $$;

-- Solo el servidor: guarda lo que respondió el proveedor.
create function public.finish_document(p_document uuid, p_status public.document_status, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_d public.electronic_documents;
begin
  select * into v_d from public.electronic_documents where id = p_document for update;
  if not found or v_d.status in ('voided', 'discarded') then raise exception 'estado_invalido' using errcode = 'P0001'; end if;
  -- Una respuesta tardía de la emisión no deshace una anulación en curso.
  if v_d.status = 'voiding' and p_status not in ('voided', 'accepted', 'voiding') then return; end if;
  -- Ni un segundo envío que falló borra lo que el primero ya logró.
  if v_d.status in ('sent', 'accepted') and p_status in ('pending', 'error') then return; end if;
  update public.electronic_documents set status = p_status, message = left(p_data ->> 'message', 500),
    issued_on = coalesce((p_data ->> 'issued_on')::date, issued_on), reason = coalesce(left(p_data ->> 'reason', 100), reason),
    link = coalesce(p_data ->> 'link', link), pdf_url = coalesce(p_data ->> 'pdf_url', pdf_url), xml_url = coalesce(p_data ->> 'xml_url', xml_url),
    cdr_url = coalesce(p_data ->> 'cdr_url', cdr_url), updated_at = now()
  where id = p_document;
  if p_status is distinct from v_d.status then
    perform private.log(v_d.org_id, 'estado', 'comprobante', p_document::text, jsonb_build_object('nombre', v_d.series || '-' || v_d.number, 'estado', p_status));
  end if;
end $$;

-- Una venta con comprobante vigente no se anula por su lado: antes va la baja o la nota de crédito.
create function private.guard_sale_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.electronic_documents d where d.org_id = new.org_id and d.sale_id = new.id and d.type <> 3 and not d.is_demo
      and d.status in ('pending', 'sent', 'accepted', 'voiding')
      and not exists (select 1 from public.electronic_documents n where n.org_id = d.org_id and n.ref_id = d.id and n.status in ('sent', 'accepted'))
  ) then raise exception 'venta_con_comprobante' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger sales_document_guard before update on public.sales
  for each row when (old.status = 'completed' and new.status = 'voided') execute function private.guard_sale_document();

revoke execute on function public.save_invoice_settings(uuid, jsonb, text, text), public.reserve_document(uuid, uuid, smallint, text),
  public.discard_document(uuid, uuid), public.finish_document(uuid, public.document_status, jsonb) from public, anon, authenticated;
grant execute on function public.save_invoice_settings(uuid, jsonb, text, text), public.reserve_document(uuid, uuid, smallint, text),
  public.discard_document(uuid, uuid) to authenticated;
grant execute on function public.finish_document(uuid, public.document_status, jsonb) to service_role;
