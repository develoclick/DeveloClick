import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Empresa } from "@/lib/sesion";
import { esId, leerAjustes, type DatosCliente, type Linea } from "@/modulos/cotizaciones/datos";
import { filtrosDeBusqueda } from "@/lib/busqueda";
import type { Metodo } from "./metodos";

export type FilaVenta = {
  id: string; code: string; status: "completed" | "voided"; customer_id: string | null; customer_name: string | null; quote_id: string | null; sold_on: string;
  currency: string; subtotal: number; tax: number; total: number; paid: number; credit: number; external_document: string | null; created_by_email: string | null; created_at: string;
};
export type Venta = FilaVenta & {
  customer_data: DatosCliente | null; tax_name: string; tax_rate: number; tax_included: boolean; note: string | null;
  voided_at: string | null; voided_by_email: string | null; void_reason: string | null;
};
export type LineaVenta = Linea & { moved_stock: boolean };
export type Pago = { id: number; method: Metodo; amount: number; reference: string | null };
export type FiltrosVenta = { q?: string; ver?: string; desde?: string; hasta?: string; cliente?: string };
type PorMoneda = { currency: string; sales: number; total: number };
export type Reporte = {
  totals: (PorMoneda & { tax: number; credit: number })[]; days: (PorMoneda & { day: string })[];
  products: { name: string; unit: string; currency: string; quantity: number; total: number }[];
  customers: (PorMoneda & { customer_id: string | null; name: string })[]; sellers: (PorMoneda & { name: string })[];
  methods: { method: Metodo; currency: string; total: number }[]; /** Nulo si esta persona no puede ver costos. */
  margin: { net: number; cost: number } | null;
};

export const POR_PAGINA = 50;
const FILA = "id, code, status, customer_id, customer_name, quote_id, sold_on, currency, subtotal, tax, total, paid, credit, external_document, created_by_email, created_at";
export const esFecha = (f?: string) => (f && /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) ? f : undefined);

function consulta(db: SupabaseClient, org: string, f: FiltrosVenta) {
  let c = db.from("sale_list").select(FILA, { count: "exact" }).eq("org_id", org);
  if (f.ver === "anuladas") c = c.eq("status", "voided");
  else if (f.ver === "credito") c = c.eq("status", "completed").gt("credit", 0);
  if (f.cliente && esId(f.cliente)) c = c.eq("customer_id", f.cliente);
  const desde = esFecha(f.desde), hasta = esFecha(f.hasta);
  if (desde) c = c.gte("sold_on", desde);
  if (hasta) c = c.lte("sold_on", hasta);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["code", "customer_name", "external_document"])) c = c.or(x);
  return c.order("number", { ascending: false });
}

export async function listarVentas(db: SupabaseClient, org: string, f: FiltrosVenta, pagina = 1, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  const { data, count, error } = await consulta(db, org, f).range(desde, desde + porPagina - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer las ventas");
  return { ventas: (data ?? []) as FilaVenta[], total: count ?? 0 };
}

export async function todasLasVentas(db: SupabaseClient, org: string, f: FiltrosVenta) {
  const todo: FilaVenta[] = [];
  for (let d = 0; d < 20_000; d += 1000) {
    const { data, error } = await consulta(db, org, f).range(d, d + 999);
    if (error && error.code !== "PGRST103") throw new Error("No se pudo exportar");
    todo.push(...((data ?? []) as FilaVenta[]));
    if ((data ?? []).length < 1000) break;
  }
  return todo;
}

export async function leerVenta(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const [v, l, p] = await Promise.all([
    db.from("sale_list").select(`${FILA}, customer_data, tax_name, tax_rate, tax_included, note, voided_at, voided_by_email, void_reason`).eq("org_id", org).eq("id", id).maybeSingle(),
    db.from("sale_items").select("product_id, sku, description, unit, quantity, unit_price, discount, total, moved_stock").eq("org_id", org).eq("sale_id", id).order("position"),
    db.from("sale_payments").select("id, method, amount, reference").eq("org_id", org).eq("sale_id", id).order("id"),
  ]);
  if (v.error || l.error || p.error) throw new Error("No se pudo leer la venta");
  return v.data && { venta: v.data as unknown as Venta, lineas: l.data as LineaVenta[], pagos: p.data as Pago[] };
}

/** La venta vigente que salió de una cotización. Nula sin la aplicación: el RLS no devuelve nada. */
export async function ventaDeCotizacion(db: SupabaseClient, org: string, cotizacion: string) {
  const { data } = await db.from("sale_list").select("id, code").eq("org_id", org).eq("quote_id", cotizacion).eq("status", "completed").maybeSingle();
  return data as { id: string; code: string } | null;
}

/** El impuesto de la última venta; en la primera, el de cotizaciones o el general del país. */
export async function impuestoHabitual(db: SupabaseClient, empresa: Empresa) {
  const { data } = await db.from("sale_list").select("tax_name, tax_rate, tax_included").eq("org_id", empresa.id).order("number", { ascending: false }).limit(1);
  const u = data?.[0] as { tax_name: string; tax_rate: number; tax_included: boolean } | undefined;
  return u ?? (await leerAjustes(db, empresa));
}

export async function reporteVentas(db: SupabaseClient, org: string, desde: string, hasta: string) {
  const { data, error } = await db.rpc("sales_report", { p_org: org, p_from: desde, p_to: hasta });
  if (error) throw new Error("No se pudo leer el reporte");
  return data as Reporte;
}

/** Soles y dólares por separado: «S/ 120.00 + US$ 15.00». */
export const porMoneda = (xs: { currency: string; total: number }[], dinero: (n: number, m: string) => string) => xs.map((x) => dinero(x.total, x.currency)).join(" + ") || "—";
