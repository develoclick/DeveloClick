import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { esId } from "@/modulos/cotizaciones/datos";
import { filtrosDeBusqueda } from "@/lib/busqueda";
import type { Metodo } from "@/modulos/ventas/metodos";
import type { EstadoDeuda } from "./estados";

export type Deuda = {
  id: string; customer_id: string; customer_name: string; customer_phone: string | null; sale_id: string | null; concept: string; currency: string;
  amount: number; paid: number; balance: number; issued_on: string; due_on: string; next_contact_on: string | null; state: EstadoDeuda; days_overdue: number;
  pending: boolean; contact_today: boolean; canceled_at: string | null; cancel_reason: string | null; created_by_email: string | null;
};
export type Abono = { id: string; method: Metodo; amount: number; reference: string | null; paid_on: string; created_by_email: string | null; voided_at: string | null; void_reason: string | null };
export type Gestion = { id: number; note: string; next_contact_on: string | null; old_due_on: string | null; new_due_on: string | null; created_by_email: string | null; created_at: string };
export type ResumenDeudas = { total: number; pending: number; overdue: number; contact_today: number; amounts: { currency: string; pending: number; overdue: number; week: number; d30: number; d60: number; d61: number }[] };
export type FiltrosDeuda = { q?: string; ver?: string; cliente?: string };

export const POR_PAGINA = 50;
const FILA = "id, customer_id, customer_name, customer_phone, sale_id, concept, currency, amount, paid, balance, issued_on, due_on, next_contact_on, state, days_overdue, pending, contact_today, canceled_at, cancel_reason, created_by_email";

function consulta(db: SupabaseClient, org: string, f: FiltrosDeuda) {
  let c = db.from("receivable_list").select(FILA, { count: "exact" }).eq("org_id", org);
  if (f.ver === "vencidas") c = c.eq("state", "overdue");
  else if (f.ver === "semana") c = c.eq("due_week", true);
  else if (f.ver === "llamar") c = c.eq("contact_today", true);
  else if (f.ver === "pagadas") c = c.eq("state", "paid");
  else if (f.ver === "canceladas") c = c.eq("state", "canceled");
  else if (f.ver !== "todas") c = c.eq("pending", true);
  if (f.cliente && esId(f.cliente)) c = c.eq("customer_id", f.cliente);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["customer_name", "concept"])) c = c.or(x);
  // Primero lo que más tiempo lleva vencido.
  return c.order("due_on").order("id");
}

export async function listarDeudas(db: SupabaseClient, org: string, f: FiltrosDeuda, pagina = 1, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  const { data, count, error } = await consulta(db, org, f).range(desde, desde + porPagina - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer las cuentas por cobrar");
  return { deudas: (data ?? []) as Deuda[], total: count ?? 0 };
}

export async function todasLasDeudas(db: SupabaseClient, org: string, f: FiltrosDeuda) {
  const todo: Deuda[] = [];
  for (let d = 0; d < 20_000; d += 1000) {
    const { data, error } = await consulta(db, org, f).range(d, d + 999);
    if (error && error.code !== "PGRST103") throw new Error("No se pudo exportar");
    todo.push(...((data ?? []) as Deuda[]));
    if ((data ?? []).length < 1000) break;
  }
  return todo;
}

export async function leerDeuda(db: SupabaseClient, org: string, id: string) {
  if (!esId(id)) return null;
  const [d, a, g] = await Promise.all([
    db.from("receivable_list").select(FILA).eq("org_id", org).eq("id", id).maybeSingle(),
    db.from("receivable_payments").select("id, method, amount, reference, paid_on, created_by_email, voided_at, void_reason").eq("org_id", org).eq("receivable_id", id).order("created_at", { ascending: false }),
    db.from("receivable_notes").select("id, note, next_contact_on, old_due_on, new_due_on, created_by_email, created_at").eq("org_id", org).eq("receivable_id", id).order("id", { ascending: false }),
  ]);
  if (d.error || a.error || g.error) throw new Error("No se pudo leer la deuda");
  return d.data && { deuda: d.data as unknown as Deuda, abonos: a.data as Abono[], gestiones: g.data as Gestion[] };
}

/** Todo lo que un cliente tiene por pagar, de lo que vence antes a lo que vence después. */
export async function pendientesDe(db: SupabaseClient, org: string, cliente: string) {
  const { data, error } = await db.from("receivable_list").select("id, concept, currency, balance, due_on, days_overdue, issued_on").eq("org_id", org).eq("customer_id", cliente).eq("pending", true).order("due_on").order("id");
  if (error) throw new Error("No se pudo leer lo que debe este cliente");
  return data as Pick<Deuda, "id" | "concept" | "currency" | "balance" | "due_on" | "days_overdue" | "issued_on">[];
}

/** Suma por moneda, sin errores de coma flotante. */
export function saldoPorMoneda(deudas: { currency: string; balance: number }[]) {
  const s = new Map<string, number>();
  for (const d of deudas) s.set(d.currency, (s.get(d.currency) ?? 0) + Math.round(d.balance * 100));
  return [...s].map(([moneda, n]): [string, number] => [moneda, n / 100]);
}

export async function deudaDeVenta(db: SupabaseClient, org: string, venta: string) {
  const { data } = await db.from("receivable_list").select("id, balance, due_on, state, amount, paid, canceled_at").eq("org_id", org).eq("sale_id", venta).maybeSingle();
  return data as Pick<Deuda, "id" | "balance" | "due_on" | "state" | "amount" | "paid" | "canceled_at"> | null;
}

export async function resumenDeudas(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("receivables_summary", { p_org: org });
  if (error) throw new Error("No se pudo leer el resumen");
  return data as ResumenDeudas;
}
