-- La venta se cobra con un link. El dinero sigue en un solo sitio: la deuda que la venta
-- ya crea. El link la cobra y la venta muestra cómo va.

-- Boleta (2) o factura (1) que se emite cuando el pago se confirme. Es una intención:
-- el comprobante de verdad vive en electronic_documents.
alter table public.sales add column pending_document smallint check (pending_document in (1, 2));

-- Un link por lo que falta pagar de la venta. Si ya hay uno abierto por ese importe, devuelve ese.
create function public.charge_sale_with_link(p_org uuid, p_sale uuid, p_expires date, p_document smallint default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_r public.receivables; v_link uuid;
begin
  perform private.assert_app_write(p_org, 'ventas');
  perform private.assert_app_write(p_org, 'cuentas-por-cobrar');
  perform private.assert_app_write(p_org, 'links-de-pago');
  -- Este candado también pone en fila dos clics seguidos.
  select * into v_r from public.receivables where org_id = p_org and sale_id = p_sale for update;
  if not found then raise exception 'venta_sin_saldo' using errcode = 'P0001'; end if;
  if v_r.canceled_at is not null or v_r.paid >= v_r.amount then raise exception 'venta_sin_saldo' using errcode = 'P0001'; end if;
  update public.sales set pending_document = p_document where id = p_sale and org_id = p_org;
  select id into v_link from public.payment_link_list
  where org_id = p_org and receivable_id = v_r.id and amount = v_r.amount - v_r.paid and state in ('pending', 'reported') order by created_at desc limit 1;
  if found then return v_link; end if;
  return public.create_payment_link(p_org, gen_random_uuid(), jsonb_build_object('receivable_id', v_r.id, 'concept', v_r.concept,
    'amount', v_r.amount - v_r.paid, 'currency', v_r.currency, 'expires_on', p_expires));
end $$;
revoke execute on function public.charge_sale_with_link(uuid, uuid, date, smallint) from public, anon;
grant execute on function public.charge_sale_with_link(uuid, uuid, date, smallint) to authenticated;

-- Anular la venta cierra sus links. Si el cliente avisó que pagó, primero se revisa ese aviso.
create function private.sale_void_links() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.payment_link_reports p join public.payment_links l on l.org_id = p.org_id and l.id = p.link_id
      join public.receivables r on r.org_id = l.org_id and r.id = l.receivable_id
    where r.org_id = new.org_id and r.sale_id = new.id and p.status = 'new' and l.canceled_at is null
  ) then raise exception 'aviso_sin_revisar' using errcode = 'P0001'; end if;
  update public.payment_links l set canceled_at = now(), canceled_by_email = new.voided_by_email, cancel_reason = 'Venta anulada'
  from public.receivables r where r.org_id = new.org_id and r.sale_id = new.id and l.org_id = r.org_id and l.receivable_id = r.id and l.paid_at is null and l.canceled_at is null;
  return new;
end $$;
revoke execute on function private.sale_void_links() from public, anon, authenticated;
create trigger sales_void_links before update on public.sales
  for each row when (old.status = 'completed' and new.status = 'voided') execute function private.sale_void_links();

-- Igual que antes, más la venta que cobra el link.
create or replace view public.payment_link_list with (security_invoker = true) as
  select l.id, l.org_id, l.token, l.concept, l.customer_id, c.name as customer_name, c.phone as customer_phone, l.receivable_id, l.currency, l.amount,
    l.expires_on, l.created_by_email, l.created_at, l.paid_at, l.paid_on, l.paid_method, l.paid_reference, l.confirmed_by_email,
    l.canceled_at, l.canceled_by_email, l.cancel_reason,
    case when l.canceled_at is not null then 'canceled' when l.paid_at is not null then 'paid'
      when exists (select 1 from public.payment_link_reports p where p.org_id = l.org_id and p.link_id = l.id and p.status = 'new') then 'reported'
      when r.id is not null and (r.canceled_at is not null or r.amount - r.paid < l.amount) then 'outdated'
      when l.expires_on < private.today_in(o.country) then 'expired' else 'pending' end as state,
    r.sale_id
  from public.payment_links l
  join public.organizations o on o.id = l.org_id
  left join public.customers c on c.org_id = l.org_id and c.id = l.customer_id
  left join public.receivables r on r.org_id = l.org_id and r.id = l.receivable_id;

-- collection: cómo va el cobro. Se calcula de la deuda y sus links; no se guarda, así no se contradice.
create or replace view public.sale_list with (security_invoker = true) as
  select s.id, s.org_id, s.number, s.code, s.status, s.customer_id, s.customer_data, s.customer_data ->> 'name' as customer_name,
    s.quote_id, s.sold_on, s.currency, s.tax_name, s.tax_rate, s.tax_included, s.subtotal, s.tax, s.total, s.paid, s.total - s.paid as credit,
    s.note, s.created_by_email, s.created_at, s.voided_at, s.voided_by_email, s.void_reason, s.external_document, s.returned_total, s.returned_credit,
    s.pending_document,
    case when s.status = 'voided' then 'voided' when s.paid >= s.total then 'paid' when r.id is null then 'credit' when r.canceled_at is not null then 'closed'
      when r.paid >= r.amount then 'paid'
      -- El mínimo obliga a buscar solo los links de esta venta: con «exists», Postgres recorría los de toda la empresa.
      else (
        select case when min(k.orden) = 1 then 'reported' when r.paid > 0 or s.paid > 0 then 'partial' when min(k.orden) = 2 then 'waiting' else 'credit' end
        from (
          select case when exists (select 1 from public.payment_link_reports p where p.org_id = l.org_id and p.link_id = l.id and p.status = 'new') then 1
            when l.amount <= r.amount - r.paid and l.expires_on >= private.today_in(o.country) then 2 end as orden
          from public.payment_links l join public.organizations o on o.id = l.org_id
          where l.org_id = s.org_id and l.receivable_id = r.id and l.canceled_at is null and l.paid_at is null) k) end as collection
  from public.sales s
  left join public.receivables r on r.org_id = s.org_id and r.sale_id = s.id;

-- Igual que antes, más el detalle de la venta y, ya pagada, su comprobante. Sin nombre del cliente, vendedor ni notas.
create or replace function public.public_payment_link(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('company', o.name, 'country', o.country, 'phone', o.phone, 'concept', l.concept, 'amount', l.amount, 'currency', l.currency,
    'expires_on', l.expires_on, 'state', l.state, 'paid_on', case when l.state = 'paid' then l.paid_on end,
    'rejected', case when l.state = 'pending' then (select p.reject_reason from public.payment_link_reports p where p.link_id = l.id order by p.created_at desc limit 1) end,
    'accounts', case when l.state = 'pending' then (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'method', a.method, 'label', a.label, 'holder', a.holder,
        'number', a.number, 'interbank', a.interbank, 'qr', a.qr) order by a.created_at), '[]'::jsonb)
      from public.collection_accounts a where a.org_id = l.org_id and a.archived_at is null and a.currency = l.currency) else '[]'::jsonb end,
    'sale', case when l.state in ('pending', 'reported', 'paid') and private.has_app(l.org_id, 'ventas') then (
      select jsonb_build_object('code', s.code, 'total', s.total, 'tax_name', s.tax_name, 'tax', s.tax, 'tax_included', s.tax_included, 'returned', s.returned_total,
        'items', (select jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity, 'unit', i.unit, 'total', i.total) order by i.position)
          from public.sale_items i where i.org_id = s.org_id and i.sale_id = s.id))
      from public.sales s where s.org_id = l.org_id and s.id = l.sale_id and s.status = 'completed') end,
    'document', case when l.state = 'paid' and private.has_app(l.org_id, 'ventas') then (
      select jsonb_build_object('type', d.type, 'series', d.series, 'number', d.number, 'url', coalesce(d.pdf_url, d.link))
      from public.electronic_documents d where d.org_id = l.org_id and d.sale_id = l.sale_id and d.type in (1, 2) and d.status = 'accepted' and not d.is_demo
        and coalesce(d.pdf_url, d.link) is not null order by d.created_at desc limit 1) end)
  from public.payment_link_list l join public.organizations o on o.id = l.org_id
  where l.token = p_token and private.has_app(l.org_id, 'links-de-pago')
$$;
