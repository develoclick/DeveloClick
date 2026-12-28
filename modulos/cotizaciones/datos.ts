import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Empresa } from "@/lib/sesion";
import { admiteAproximada, filtrosDeBusqueda } from "@/lib/busqueda";
import { PAISES } from "@/modulos/organizacion/paises";
import { COLUMNAS_TARIFA, tarifaDe, type ProductoFila } from "@/modulos/inventario/datos";
import type { Tarifa } from "@/lib/precios";
import type { ClienteHallado } from "./acciones";
import type { EstadoCotizacion } from "./estados";

export type DatosCliente = { name: string; tax_id: string | null; contact: string | null; email: string | null; phone: string | null; address: string | null };
export type Cliente = DatosCliente & { id: string; archived_at: string | null; notes: string | null; /** Se le cobra siempre el precio por mayor. */ wholesale: boolean };
export type Emisor = { name: string; tax_id: string | null; phone: string | null; address: string | null; country: string };
export type FilaCotizacion = {
  id: string; code: string | null; version: number; subject: string | null; currency: string; total: number; valid_until: string; created_at: string;
  sent_at: string | null; customer_id: string; customer_name: string; state: EstadoCotizacion; expiring: boolean; follow_up: boolean;
  next_action: string | null; next_action_on: string | null; created_by_email: string | null;
};
export type Cotizacion = FilaCotizacion & {
  number: number | null; tax_name: string; tax_rate: number; tax_included: boolean; terms: string | null; subtotal: number; tax: number;
  customer_data: DatosCliente | null; issuer_data: Emisor | null; closed_at: string | null;
};
export type Linea = {
  product_id: string | null; sku: string | null; description: string; unit: string; quantity: number; unit_price: number; discount: number; total: number;
};
export type Ajustes = {
  prefix: string; start_number: number; tax_name: string; tax_rate: number; tax_included: boolean; validity_days: number; terms: string | null; guardados: boolean;
};
export type Resumen = { total: number; open: number; expiring: number; expired: number; follow_up: number; amounts: { currency: string; total: number }[] };

export const POR_PAGINA = 50;
const FILA = "id, code, version, subject, currency, total, valid_until, created_at, sent_at, customer_id, customer_name, state, expiring, follow_up, next_action, next_action_on, created_by_email";
const CLIENTE = "id, name, tax_id, contact, email, phone, address, archived_at, notes, wholesale";
export const esId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

export type Filtros = { q?: string; ver?: string; cliente?: string };

function consulta(db: SupabaseClient, org: string, f: Filtros) {
  let c = db.from("quote_list").select(FILA, { count: "exact" }).eq("org_id", org);
  if (f.ver === "seguimiento") c = c.eq("follow_up", true);
  else if (f.ver) c = c.eq("state", f.ver);
  else c = c.neq("state", "replaced");
  if (f.cliente) c = c.eq("customer_id", f.cliente);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["code", "customer_name", "subject"])) c = c.or(x);
  return c.order("created_at", { ascending: false }).order("id");
}

export async function listarCotizaciones(db: SupabaseClient, org: string, f: Filtros, pagina = 1, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  const { data, count, error } = await consulta(db, org, f).range(desde, desde + porPagina - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer las cotizaciones");
  return { cotizaciones: (data ?? []) as FilaCotizacion[], total: count ?? 0 };
}

export const MAX_EXPORTADAS = 20_000;
export async function todasLasCotizaciones(db: SupabaseClient, org: string, f: Filtros) {
  const todo: FilaCotizacion[] = [];
  for (let d = 0; d < MAX_EXPORTADAS; d += 1000) {
    const { data, error } = await consulta(db, org, f).range(d, d + 999);
    if (error && error.code !== "PGRST103") throw new Error("No se pudo exportar");
    todo.push(...((data ?? []) as FilaCotizacion[]));
    if ((data ?? []).length < 1000) break;
  }
  return todo;
}

export async function leerCotizacion(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const [q, l] = await Promise.all([
    db.from("quote_list").select(`${FILA}, number, tax_name, tax_rate, tax_included, terms, subtotal, tax, customer_data, issuer_data, closed_at`).eq("org_id", org).eq("id", id).maybeSingle(),
    db.from("quote_items").select("product_id, sku, description, unit, quantity, unit_price, discount, total").eq("org_id", org).eq("quote_id", id).order("position"),
  ]);
  if (q.error || l.error) throw new Error("No se pudo leer la cotización");
  return q.data && { cotizacion: q.data as unknown as Cotizacion, lineas: l.data as Linea[] };
}

/** Las demás versiones de la misma cotización. */
export async function versiones(db: SupabaseClient, org: string, c: Cotizacion) {
  if (!c.number) return [];
  const { data, error } = await db.from("quote_list").select("id, version, state").eq("org_id", org).eq("number", c.number).neq("id", c.id).order("version");
  if (error) throw new Error("No se pudieron leer las versiones");
  return data as { id: string; version: number; state: EstadoCotizacion }[];
}

/** Lo que el formulario necesita saber de un cliente. */
export const comoHallado = (c: Cliente): ClienteHallado => ({ id: c.id, nombre: c.name, detalle: [c.tax_id, c.contact].filter(Boolean).join(" · "), mayorista: c.wholesale });

/** Stock y precios actuales de los productos de unas líneas. Vacío sin Inventario: el RLS no devuelve nada. */
export async function stockDe(db: SupabaseClient, org: string, lineas: { product_id: string | null }[]) {
  const ids = [...new Set(lineas.flatMap((l) => l.product_id ?? []))];
  if (!ids.length) return new Map<string, { stock: number; costo?: number; tarifa: Tarifa }>();
  const { data } = await db.from("product_list").select(`id, stock, cost, ${COLUMNAS_TARIFA}`).eq("org_id", org).in("id", ids);
  return new Map(((data ?? []) as unknown as ProductoFila[]).map((p) => [p.id, { stock: p.stock, costo: p.cost ?? undefined, tarifa: tarifaDe(p) }]));
}

export async function leerAjustes(db: SupabaseClient, empresa: Empresa): Promise<Ajustes> {
  const { data, error } = await db.from("quote_settings").select("prefix, start_number, tax_name, tax_rate, tax_included, validity_days, terms").eq("org_id", empresa.id).maybeSingle();
  if (error) throw new Error("No se pudieron leer los ajustes");
  if (data) return { ...(data as Omit<Ajustes, "guardados">), guardados: true };
  const pais = PAISES.find((p) => p.codigo === empresa.country);
  return { prefix: "COT", start_number: 1, tax_name: pais?.impuesto ?? "IVA", tax_rate: pais?.tasa ?? 0, tax_included: true, validity_days: 15, terms: null, guardados: false };
}

export async function leerLogo(db: SupabaseClient, org: string) {
  const { data } = await db.from("quote_settings").select("logo").eq("org_id", org).maybeSingle();
  return (data?.logo ?? null) as string | null;
}

export async function resumenCotizaciones(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("quotes_summary", { p_org: org });
  if (error) throw new Error("No se pudo leer el resumen");
  return data as Resumen;
}

export async function listarClientes(db: SupabaseClient, org: string, f: { q?: string; ver?: string }, pagina = 1, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  const pedir = async (aproximada: boolean) => {
    let c = db.from("customers").select(CLIENTE, { count: "exact" }).eq("org_id", org);
    c = f.ver === "archivados" ? c.not("archived_at", "is", null) : c.is("archived_at", null);
    for (const x of filtrosDeBusqueda(f.q ?? "", ["name", "tax_id", "contact"], { aproximada })) c = c.or(x);
    const { data, count, error } = await c.order("name").order("id").range(desde, desde + porPagina - 1);
    if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer los clientes");
    return { clientes: (data ?? []) as Cliente[], total: count ?? 0, parecidos: aproximada, fuera: Boolean(error) };
  };
  const r = await pedir(false);
  return r.clientes.length || r.fuera || !admiteAproximada(f.q ?? "") ? r : pedir(true);
}

export async function leerCliente(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const { data } = await db.from("customers").select(CLIENTE).eq("org_id", org).eq("id", id).maybeSingle();
  return data as Cliente | null;
}
