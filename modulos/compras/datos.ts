import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { filtrosDeBusqueda } from "@/lib/busqueda";
import { exigirApp, type Empresa } from "@/lib/sesion";
import { esId } from "@/modulos/cotizaciones/datos";
import { PAISES } from "@/modulos/organizacion/paises";
import { esFecha } from "@/modulos/ventas/datos";
import type { Metodo } from "@/modulos/ventas/metodos";
import type { ModoImpuesto } from "./esquema";

export type FilaCompra = {
  id: string; code: string; status: "completed" | "voided"; supplier_id: string | null; supplier_name: string | null; document: string | null; bought_on: string; currency: string;
  subtotal: number; tax: number; total: number; paid: number; balance: number; due_on: string | null; pending: boolean; overdue: boolean; created_by_email: string | null; created_at: string;
};
export type Compra = FilaCompra & { tax_rate: number; tax_included: boolean; note: string | null; voided_at: string | null; voided_by_email: string | null; void_reason: string | null };
export type LineaComprada = { product_id: string; description: string; unit: string; factor: number; quantity: number; unit_price: number; total: number; unit_cost: number; prev_cost: number };
export type PagoCompra = { id: string; method: Metodo; amount: number; reference: string | null; paid_on: string; cash_movement_id: string | null; created_by_email: string | null; voided_at: string | null; void_reason: string | null };
export type Proveedor = { id: string; name: string; tax_id: string | null; contact: string | null; phone: string | null; email: string | null; notes: string | null; archived_at: string | null };
export type ResumenCompras = { purchases: number; pending: number; overdue: number };
export type FiltrosCompra = { q?: string; ver?: string; desde?: string; hasta?: string; proveedor?: string };

export const POR_PAGINA = 50;
const FILA = "id, code, status, supplier_id, supplier_name, document, bought_on, currency, subtotal, tax, total, paid, balance, due_on, pending, overdue, created_by_email, created_at";
const PROVEEDOR = "id, name, tax_id, contact, phone, email, notes, archived_at";

/** Una compra enseña los costos: solo entra quien puede verlos. */
export async function exigirCompras() {
  const c = await exigirApp("inventario");
  if (!c.veCostos) redirect("/dashboard/inventario");
  return c;
}

function consulta(db: SupabaseClient, org: string, f: FiltrosCompra) {
  let c = db.from("purchase_list").select(FILA, { count: "exact" }).eq("org_id", org);
  if (f.ver === "anuladas") c = c.eq("status", "voided");
  else if (f.ver === "pagar") c = c.eq("pending", true);
  if (f.proveedor && esId(f.proveedor)) c = c.eq("supplier_id", f.proveedor);
  const desde = esFecha(f.desde), hasta = esFecha(f.hasta);
  if (desde) c = c.gte("bought_on", desde);
  if (hasta) c = c.lte("bought_on", hasta);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["code", "supplier_name", "document"])) c = c.or(x);
  // Lo que se debe, por orden de vencimiento.
  if (f.ver === "pagar") c = c.order("due_on");
  return c.order("number", { ascending: false });
}

export async function listarCompras(db: SupabaseClient, org: string, f: FiltrosCompra, pagina = 1, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  const { data, count, error } = await consulta(db, org, f).range(desde, desde + porPagina - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer las compras");
  return { compras: (data ?? []) as FilaCompra[], total: count ?? 0 };
}

export async function todasLasCompras(db: SupabaseClient, org: string, f: FiltrosCompra) {
  const todo: FilaCompra[] = [];
  for (let d = 0; d < 20_000; d += 1000) {
    const { data, error } = await consulta(db, org, f).range(d, d + 999);
    if (error && error.code !== "PGRST103") throw new Error("No se pudo exportar");
    todo.push(...((data ?? []) as FilaCompra[]));
    if ((data ?? []).length < 1000) break;
  }
  return todo;
}

export async function leerCompra(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const [c, l, p] = await Promise.all([
    db.from("purchase_list").select(`${FILA}, tax_rate, tax_included, note, voided_at, voided_by_email, void_reason`).eq("org_id", org).eq("id", id).maybeSingle(),
    db.from("purchase_items").select("product_id, description, unit, factor, quantity, unit_price, total, unit_cost, prev_cost").eq("org_id", org).eq("purchase_id", id).order("position"),
    db.from("purchase_payments").select("id, method, amount, reference, paid_on, cash_movement_id, created_by_email, voided_at, void_reason").eq("org_id", org).eq("purchase_id", id).order("created_at"),
  ]);
  if (c.error || l.error || p.error) throw new Error("No se pudo leer la compra");
  return c.data && { compra: c.data as unknown as Compra, lineas: l.data as LineaComprada[], pagos: p.data as PagoCompra[] };
}

export async function resumenCompras(db: SupabaseClient, org: string, proveedor?: string) {
  const { data, error } = await db.rpc("purchases_summary", { p_org: org, p_supplier: proveedor ?? null });
  if (error) throw new Error("No se pudo leer el resumen de compras");
  return (data as ResumenCompras[])[0];
}

/** Cómo se registró la última compra; en la primera, el impuesto general del país incluido en el precio. */
export async function impuestoCompra(db: SupabaseClient, empresa: Empresa): Promise<{ modo: ModoImpuesto; tasa: number }> {
  const { data } = await db.from("purchase_list").select("tax_rate, tax_included").eq("org_id", empresa.id).order("number", { ascending: false }).limit(1);
  const u = data?.[0] as { tax_rate: number; tax_included: boolean } | undefined;
  const tasa = PAISES.find((p) => p.codigo === empresa.country)?.tasa ?? 0;
  if (!u) return { modo: "incluido", tasa };
  return u.tax_rate === 0 ? { modo: "sin", tasa } : { modo: u.tax_included ? "incluido" : "aparte", tasa: u.tax_rate };
}

export async function listarProveedores(db: SupabaseClient, org: string, f: { q?: string; ver?: string }, pagina = 1, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  let c = db.from("suppliers").select(PROVEEDOR, { count: "exact" }).eq("org_id", org);
  c = f.ver === "archivados" ? c.not("archived_at", "is", null) : c.is("archived_at", null);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["name", "tax_id", "contact"])) c = c.or(x);
  const { data, count, error } = await c.order("name").order("id").range(desde, desde + porPagina - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer los proveedores");
  return { proveedores: (data ?? []) as Proveedor[], total: count ?? 0 };
}

export async function leerProveedor(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const { data } = await db.from("suppliers").select(PROVEEDOR).eq("org_id", org).eq("id", id).maybeSingle();
  return data as Proveedor | null;
}
