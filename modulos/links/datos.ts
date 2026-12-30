import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { filtrosDeBusqueda } from "@/lib/busqueda";
import { SITE_URL } from "@/lib/site";
import { clienteServicio } from "@/lib/supabase/servicio";
import { esId } from "@/modulos/cotizaciones/datos";
import type { Metodo } from "@/modulos/ventas/metodos";
import type { EstadoLink, TipoCuenta } from "./estados";

export type Cuenta = { id: string; method: TipoCuenta; label: string; holder: string; number: string; interbank: string | null; qr: string | null; currency: string };
export type LinkPago = {
  id: string; token: string; concept: string; customer_id: string | null; customer_name: string | null; customer_phone: string | null; receivable_id: string | null; /** Venta que cobra, si la deuda salió de una. */ sale_id: string | null;
  currency: string; amount: number; expires_on: string; created_by_email: string | null; created_at: string; state: EstadoLink;
  paid_on: string | null; paid_method: Metodo | null; paid_reference: string | null; confirmed_by_email: string | null; canceled_at: string | null; cancel_reason: string | null;
};
export type AvisoPago = {
  id: string; account_label: string; account_number: string; method: TipoCuenta; payer_name: string; reference: string; status: "new" | "confirmed" | "rejected";
  reject_reason: string | null; reviewed_by_email: string | null; created_at: string; repeated: boolean;
};
export type ResumenLinks = { total: number; reported: number; accounts: number; amounts: { currency: string; pending: number; reported: number; paid_month: number }[] };

export const POR_PAGINA = 50;
const FILA = "id, token, concept, customer_id, customer_name, customer_phone, receivable_id, sale_id, currency, amount, expires_on, created_by_email, created_at, state, paid_on, paid_method, paid_reference, confirmed_by_email, canceled_at, cancel_reason";

export const urlDePago = (token: string) => `${SITE_URL}/pagar/${token}`;

export async function resumenLinks(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("payment_links_summary", { p_org: org });
  if (error) throw new Error("No se pudo leer el resumen de links");
  return data as ResumenLinks;
}

export async function listarLinks(db: SupabaseClient, org: string, f: { q?: string; ver?: string }, pagina = 1) {
  const desde = (pagina - 1) * POR_PAGINA;
  let c = db.from("payment_link_list").select(FILA, { count: "exact" }).eq("org_id", org);
  if (f.ver) c = c.eq("state", f.ver);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["concept", "customer_name"])) c = c.or(x);
  const { data, count, error } = await c.order("created_at", { ascending: false }).order("id").range(desde, desde + POR_PAGINA - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer los links");
  return { links: (data ?? []) as LinkPago[], total: count ?? 0 };
}

export async function leerLink(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const [l, a] = await Promise.all([
    db.from("payment_link_list").select(FILA).eq("org_id", org).eq("id", id).maybeSingle(),
    db.from("payment_link_report_list").select("id, account_label, account_number, method, payer_name, reference, status, reject_reason, reviewed_by_email, created_at, repeated").eq("org_id", org).eq("link_id", id).order("created_at", { ascending: false }),
  ]);
  if (l.error || a.error) throw new Error("No se pudo leer el link");
  return l.data && { link: l.data as unknown as LinkPago, avisos: a.data as AvisoPago[] };
}

/** El link abierto más reciente de una deuda, para no crear otro sin querer. */
export async function linkDeDeuda(db: SupabaseClient, org: string, deuda: string) {
  const { data, error } = await db.from("payment_link_list").select("id, token, amount, state").eq("org_id", org).eq("receivable_id", deuda).in("state", ["pending", "reported"]).order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("No se pudieron leer los links de la deuda");
  return (data as Pick<LinkPago, "id" | "token" | "amount" | "state">[])[0] ?? null;
}

export async function listarCuentas(db: SupabaseClient, org: string) {
  const { data, error } = await db.from("collection_accounts").select("id, method, label, holder, number, interbank, qr, currency").eq("org_id", org).is("archived_at", null).order("created_at");
  if (error) throw new Error("No se pudieron leer las cuentas");
  return data as Cuenta[];
}

export type LinkPublico = {
  company: string; country: string; phone: string | null; concept: string; amount: number; currency: string; expires_on: string; state: EstadoLink;
  paid_on: string | null; rejected: string | null; accounts: Omit<Cuenta, "currency">[];
  /** Detalle, si el link cobra una venta. */
  sale: { code: string; total: number; tax_name: string; tax: number; tax_included: boolean; returned: number; items: { description: string; quantity: number; unit: string; total: number }[] } | null;
  document: { type: 1 | 2; series: string; number: number; url: string } | null;
};
export const esToken = (t: string) => /^[0-9a-f]{64}$/.test(t);

/** Lo único que ve quien no tiene cuenta. La base decide qué campos salen. */
export const leerLinkPublico = cache(async (token: string) => {
  const db = esToken(token) ? clienteServicio() : null;
  if (!db) return null;
  const { data, error } = await db.rpc("public_payment_link", { p_token: token });
  if (error) throw new Error("No se pudo leer el link de pago");
  return data as LinkPublico | null;
});
