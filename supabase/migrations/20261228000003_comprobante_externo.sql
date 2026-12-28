-- Número de la boleta o factura que la empresa emitió en otro sistema (SUNAT, su programa actual).
-- Es una anotación: DeveloClick no la emite ni comprueba que exista. Solo añade; la web anterior sigue funcionando.
alter table public.sales add column external_document text check (char_length(btrim(external_document)) between 1 and 40);

create or replace view public.sale_list with (security_invoker = true) as
  select s.id, s.org_id, s.number, s.code, s.status, s.customer_id, s.customer_data, s.customer_data ->> 'name' as customer_name,
    s.quote_id, s.sold_on, s.currency, s.tax_name, s.tax_rate, s.tax_included, s.subtotal, s.tax, s.total, s.paid, s.total - s.paid as credit,
    s.note, s.created_by_email, s.created_at, s.voided_at, s.voided_by_email, s.void_reason, s.external_document
  from public.sales s;

-- Se puede anotar después de vender, porque muchas veces la boleta se hace luego. Vacío lo borra.
create function public.set_external_document(p_org uuid, p_sale uuid, p_number text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.sales; v_new text := nullif(btrim(p_number), '');
begin
  perform private.assert_app_write(p_org, 'ventas');
  select * into v_s from public.sales where id = p_sale and org_id = p_org for update;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  if v_s.status = 'voided' then raise exception 'venta_anulada' using errcode = 'P0001'; end if;
  if char_length(v_new) > 40 then raise exception 'numero_largo' using errcode = 'P0001'; end if;
  if v_new is not distinct from v_s.external_document then return; end if;
  -- Una venta no lleva dos comprobantes: si ya se emitió desde aquí, ese es el que vale.
  if v_new is not null and exists (select 1 from public.electronic_documents where org_id = p_org and sale_id = p_sale and type <> 3
      and not is_demo and status not in ('rejected', 'voided', 'discarded')) then
    raise exception 'comprobante_emitido_aqui' using errcode = 'P0001';
  end if;
  update public.sales set external_document = v_new where id = p_sale;
  perform private.log(p_org, 'anotar', 'comprobante externo', p_sale::text,
    jsonb_build_object('nombre', v_s.code, 'antes', v_s.external_document, 'numero', v_new));
end $$;
revoke execute on function public.set_external_document(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.set_external_document(uuid, uuid, text) to authenticated;
