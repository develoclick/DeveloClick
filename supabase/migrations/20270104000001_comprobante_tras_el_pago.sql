-- Una venta hecha para cobrarse con link no emite boleta ni factura hasta que se pague.
-- Única excepción: ya se entregó, y lo confirma el dueño o un administrador. Las ventas al crédito siguen igual.

alter table public.sales add column pay_first boolean not null default false;
alter table public.electronic_documents add column before_payment boolean not null default false;
comment on column public.electronic_documents.before_payment is 'Quien lo emitió (created_by_email) confirmó que ya había entregado sin cobrar.';

-- Igual que antes, más p_pay_first. Una vez marcada, la venta no se desmarca al renovar su link.
drop function public.charge_sale_with_link(uuid, uuid, date, smallint);
create function public.charge_sale_with_link(p_org uuid, p_sale uuid, p_expires date, p_document smallint default null, p_pay_first boolean default false)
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
  update public.sales set pending_document = p_document, pay_first = pay_first or p_pay_first where id = p_sale and org_id = p_org;
  select id into v_link from public.payment_link_list
  where org_id = p_org and receivable_id = v_r.id and amount = v_r.amount - v_r.paid and state in ('pending', 'reported') order by created_at desc limit 1;
  if found then return v_link; end if;
  return public.create_payment_link(p_org, gen_random_uuid(), jsonb_build_object('receivable_id', v_r.id, 'concept', v_r.concept,
    'amount', v_r.amount - v_r.paid, 'currency', v_r.currency, 'expires_on', p_expires));
end $$;
revoke execute on function public.charge_sale_with_link(uuid, uuid, date, smallint, boolean) from public, anon;
grant execute on function public.charge_sale_with_link(uuid, uuid, date, smallint, boolean) to authenticated;

-- Igual que antes, más el bloqueo.
drop function public.reserve_document(uuid, uuid, smallint, text);
create function public.reserve_document(p_org uuid, p_sale uuid, p_type smallint, p_reason text default null, p_delivered boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_s public.sales; v_set public.invoice_settings; v_ref public.electronic_documents; v_id uuid; v_series public.invoice_series; v_base smallint := p_type; v_early boolean := false;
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

  -- Vendida para cobrar con link: hasta que se pague, solo si ya se entregó y lo dice quien administra.
  if p_type <> 3 and v_s.pay_first and exists (select 1 from public.receivables r where r.org_id = p_org and r.sale_id = p_sale and r.canceled_at is null and r.paid < r.amount) then
    if not private.can_manage(p_org) then raise exception 'comprobante_sin_pago' using errcode = 'P0001'; end if;
    if p_delivered is not true then raise exception 'comprobante_sin_entrega' using errcode = 'P0001'; end if;
    v_early := true;
  end if;

  update public.invoice_series set next_number = next_number + 1 where org_id = p_org and type = p_type and base = v_base returning * into v_series;
  if not found then raise exception 'facturacion_sin_configurar' using errcode = 'P0001'; end if;
  begin
    insert into public.electronic_documents (org_id, sale_id, ref_id, type, series, number, is_demo, issued_on, currency, total, reason, created_by_email, before_payment)
    values (p_org, p_sale, case when p_type = 3 then v_ref.id end, p_type, v_series.series, v_series.next_number - 1, v_set.is_demo,
      private.org_today(p_org), v_s.currency, v_s.total, nullif(btrim(p_reason), ''), private.my_email(p_org), v_early)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'numero_repetido' using errcode = 'P0001';
  end;
  perform private.log(p_org, 'reservar', 'comprobante', v_id::text, jsonb_build_object('nombre', v_series.series || '-' || (v_series.next_number - 1)) || case when v_early then jsonb_build_object('entregado_sin_pago', true) else '{}'::jsonb end);
  return v_id;
end $$;
revoke execute on function public.reserve_document(uuid, uuid, smallint, text, boolean) from public, anon;
grant execute on function public.reserve_document(uuid, uuid, smallint, text, boolean) to authenticated;

-- Igual que antes, más pay_first.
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
    s.pay_first
  from public.sales s
  left join public.receivables r on r.org_id = s.org_id and r.sale_id = s.id;
