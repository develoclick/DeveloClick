-- Consulta diaria a SUNAT y reporte mensual para el contador.
-- No cambia datos: agrega una columna, un índice y tres funciones.

alter table public.electronic_documents add column checked_at timestamptz;
comment on column public.electronic_documents.checked_at is 'Última vez que la tarea diaria lo tomó para consultar su estado.';
create index documents_open_idx on public.electronic_documents (org_id, created_at) where status in ('pending', 'sent', 'voiding', 'error', 'rejected');

-- ------------------------------------- Tarea diaria (solo el servidor)

-- Toma los comprobantes que esperan respuesta y los marca en el mismo paso: si la tarea corre dos veces, no se repiten.
-- Pocos por empresa en cada vuelta, para que una con muchos no deje sin turno a las demás.
-- Un comprobante de prueba no se busca en la cuenta real, ni al revés.
create function public.claim_documents(p_limit integer default 25)
returns jsonb language sql security definer set search_path = '' as $$
  with turno as (
    select d.id, d.checked_at, d.created_at, row_number() over (partition by d.org_id order by d.checked_at nulls first, d.created_at) as n
    from public.electronic_documents d
    join public.invoice_settings i on i.org_id = d.org_id and i.is_demo = d.is_demo
    where d.status in ('pending', 'sent', 'voiding') and d.created_at between now() - interval '60 days' and now() - interval '10 minutes'
      and (d.checked_at is null or d.checked_at < now() - interval '12 hours')
  ), tomados as (
    update public.electronic_documents d set checked_at = now()
    where d.id in (select t.id from turno t where t.n <= 5 order by t.checked_at nulls first, t.created_at limit least(greatest(p_limit, 1), 100))
      and d.status in ('pending', 'sent', 'voiding') and (d.checked_at is null or d.checked_at < now() - interval '12 hours')
    returning d.id, d.org_id, d.type, d.series, d.number, d.is_demo, d.status, d.total
  )
  select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object('company', o.name,
    'emails', (select jsonb_agg(m.email) from public.memberships m where m.org_id = t.org_id and m.role = 'owner'))), '[]'::jsonb)
  from tomados t join public.organizations o on o.id = t.org_id
$$;

-- ------------------------------------- Lo que pide atención en el inicio

-- Lo rechazado cuenta hasta que se emite otro, se anota uno de otro sistema o se anula la venta.
create function public.documents_attention(p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'failed', count(*) filter (where d.status in ('rejected', 'error') and s.status = 'completed' and s.external_document is null and not exists (
      select 1 from public.electronic_documents x where x.org_id = d.org_id and x.sale_id = d.sale_id and x.is_demo = d.is_demo and (x.type = 3) = (d.type = 3)
        and x.status not in ('rejected', 'voided', 'discarded', 'error'))),
    'waiting', count(*) filter (where d.status in ('pending', 'sent', 'voiding') and d.created_at < now() - interval '3 days'))
  from public.electronic_documents d
  join public.invoice_settings i on i.org_id = d.org_id and i.is_demo = d.is_demo
  join public.sales s on s.org_id = d.org_id and s.id = d.sale_id
  where d.org_id = p_org and d.status in ('pending', 'sent', 'voiding', 'error', 'rejected')
$$;

-- ------------------------------------- Reporte para el contador

-- Security invoker: cada quien ve lo que ya podía ver. Sin permiso de costos, las compras llegan vacías.
-- Los comprobantes de prueba nunca cuentan.
create function public.accountant_report(p_org uuid, p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with vigente as (
    select sale_id, bool_or(type <> 3) as con_comprobante, bool_or(type = 3) as con_nota from public.electronic_documents
    where org_id = p_org and not is_demo and status not in ('rejected', 'voided', 'discarded', 'error') group by sale_id
  ), venta as (
    select s.id, s.code, s.sold_on, s.currency, s.tax_rate, s.subtotal, s.tax, s.total, s.returned_total, s.external_document,
      -- La ficha actual es la que se envía al emitir; lo guardado en la venta es el respaldo.
      coalesce(c.name, s.customer_data ->> 'name') as customer_name, coalesce(c.tax_id, s.customer_data ->> 'tax_id') as customer_tax_id,
      s.status, coalesce(v.con_comprobante, false) as con_comprobante, coalesce(v.con_nota, false) as con_nota
    from public.sales s
    left join public.customers c on c.org_id = s.org_id and c.id = s.customer_id
    left join vigente v on v.sale_id = s.id
    where s.org_id = p_org
  )
  select jsonb_build_object(
    'documents', coalesce((select jsonb_agg(jsonb_build_object('type', d.type, 'series', d.series, 'number', d.number, 'status', d.status, 'issued_on', d.issued_on, 'pdf_url', d.pdf_url,
        'ref', r.series || '-' || r.number, 'code', v.code, 'sale_id', v.id, 'currency', d.currency, 'tax_rate', v.tax_rate, 'subtotal', v.subtotal, 'tax', v.tax, 'total', d.total,
        'customer_name', v.customer_name, 'customer_tax_id', v.customer_tax_id,
        'replaced', case when d.type = 3 then v.con_nota else v.con_comprobante or v.external_document is not null end) order by d.issued_on, d.type, d.series, d.number)
      from public.electronic_documents d join venta v on v.id = d.sale_id
      left join public.electronic_documents r on r.org_id = d.org_id and r.id = d.ref_id
      where d.org_id = p_org and not d.is_demo and d.status <> 'discarded' and d.issued_on between p_from and p_to), '[]'),
    'external', coalesce((select jsonb_agg(jsonb_build_object('document', v.external_document, 'code', v.code, 'sale_id', v.id, 'sold_on', v.sold_on, 'currency', v.currency, 'tax_rate', v.tax_rate,
        'subtotal', v.subtotal, 'tax', v.tax, 'total', v.total, 'customer_name', v.customer_name, 'customer_tax_id', v.customer_tax_id) order by v.sold_on, v.code)
      from venta v where v.status = 'completed' and v.external_document is not null and not v.con_comprobante and v.sold_on between p_from and p_to), '[]'),
    'undocumented', coalesce((select jsonb_agg(jsonb_build_object('code', v.code, 'sale_id', v.id, 'sold_on', v.sold_on, 'currency', v.currency, 'total', v.total - v.returned_total, 'customer_name', v.customer_name) order by v.sold_on, v.code)
      from venta v where v.status = 'completed' and v.external_document is null and not v.con_comprobante and v.returned_total < v.total and v.sold_on between p_from and p_to), '[]'),
    'returns', coalesce((select jsonb_agg(jsonb_build_object('code', v.code, 'sale_id', v.id, 'returned_on', x.returned_on, 'currency', v.currency, 'total', x.total) order by x.returned_on, x.number)
      from public.sale_returns x join venta v on v.id = x.sale_id
      where x.org_id = p_org and x.returned_on between p_from and p_to and not v.con_nota and (v.con_comprobante or v.external_document is not null)), '[]'),
    'purchases', coalesce((select jsonb_agg(jsonb_build_object('code', b.code, 'purchase_id', b.id, 'bought_on', b.bought_on, 'document', b.document, 'supplier_name', p.name, 'supplier_tax_id', p.tax_id,
        'currency', b.currency, 'tax_rate', b.tax_rate, 'subtotal', b.subtotal, 'tax', b.tax, 'total', b.total) order by b.bought_on, b.number)
      from public.purchases b left join public.suppliers p on p.org_id = b.org_id and p.id = b.supplier_id
      where b.org_id = p_org and b.status = 'completed' and b.bought_on between p_from and p_to), '[]'))
$$;

revoke execute on function public.claim_documents(integer), public.documents_attention(uuid), public.accountant_report(uuid, date, date) from public, anon, authenticated;
grant execute on function public.claim_documents(integer) to service_role;
grant execute on function public.documents_attention(uuid), public.accountant_report(uuid, date, date) to authenticated;
