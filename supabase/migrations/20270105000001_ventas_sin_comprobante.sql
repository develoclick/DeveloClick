-- undocumented: venta vigente sin boleta ni factura. Lo rechazado, dado de baja o no emitido no cuenta, ni lo anotado
-- de otro sistema falta. Un comprobante de prueba vale solo mientras la cuenta de Nubefact sea de prueba.
-- Igual que antes, más esa columna.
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
          where l.org_id = s.org_id and l.receivable_id = r.id and l.canceled_at is null and l.paid_at is null) k) end as collection,
    s.pay_first,
    s.status = 'completed' and s.external_document is null and s.returned_total < s.total and not exists (
      select 1 from public.electronic_documents d where d.org_id = s.org_id and d.sale_id = s.id and d.type <> 3
        and d.status not in ('rejected', 'voided', 'discarded') and d.status <> 'error'
        and (not d.is_demo or exists (select 1 from public.invoice_settings i where i.org_id = d.org_id and i.is_demo))) as undocumented
  from public.sales s
  left join public.receivables r on r.org_id = s.org_id and r.sale_id = s.id;
