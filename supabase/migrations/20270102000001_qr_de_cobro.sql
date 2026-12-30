-- Código QR de cada billetera (Yape, Plin u otra) para mostrarlo en los links de pago.
-- Se guarda el texto que contiene el código, no la foto: la página lo dibuja de nuevo, nítido.
-- El QR es el del negocio, sin importe: quien paga lo escribe en su app.

alter table public.collection_accounts add column qr text
  check (qr is null or (char_length(qr) between 8 and 500 and qr ~ '^[\x20-\x7E]+$' and method = 'wallet'));

-- p_qr nulo lo retira. Mismo permiso que agregar o quitar una cuenta: decide a dónde va el dinero.
create function public.set_collection_qr(p_org uuid, p_account uuid, p_qr text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.collection_accounts;
begin
  perform private.assert_accounts_manage(p_org);
  update public.collection_accounts set qr = p_qr where id = p_account and org_id = p_org and archived_at is null returning * into v;
  if not found then raise exception 'no_encontrado' using errcode = 'P0001'; end if;
  perform private.log(p_org, case when p_qr is null then 'quitar_qr' else 'agregar_qr' end, 'cuenta_de_cobro', p_account::text,
    jsonb_build_object('nombre', v.label, 'numero', v.number, 'qr', p_qr));
end $$;
revoke execute on function public.set_collection_qr(uuid, uuid, text) from public, anon;
grant execute on function public.set_collection_qr(uuid, uuid, text) to authenticated;

-- Igual que antes, más el QR de cada cuenta.
create or replace function public.public_payment_link(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('company', o.name, 'country', o.country, 'phone', o.phone, 'concept', l.concept, 'amount', l.amount, 'currency', l.currency,
    'expires_on', l.expires_on, 'state', l.state, 'paid_on', case when l.state = 'paid' then l.paid_on end,
    'rejected', case when l.state = 'pending' then (select p.reject_reason from public.payment_link_reports p where p.link_id = l.id order by p.created_at desc limit 1) end,
    'accounts', case when l.state = 'pending' then (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'method', a.method, 'label', a.label, 'holder', a.holder,
        'number', a.number, 'interbank', a.interbank, 'qr', a.qr) order by a.created_at), '[]'::jsonb)
      from public.collection_accounts a where a.org_id = l.org_id and a.archived_at is null and a.currency = l.currency) else '[]'::jsonb end)
  from public.payment_link_list l join public.organizations o on o.id = l.org_id
  where l.token = p_token and private.has_app(l.org_id, 'links-de-pago')
$$;
