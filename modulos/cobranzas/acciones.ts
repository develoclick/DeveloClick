"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fechaEn } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import { dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { fallo, numero, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { camposCliente, comoCliente, type ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import { esMetodo } from "@/modulos/ventas/metodos";

const refrescar = () => revalidatePath("/dashboard", "layout");
const fecha = z.preprocess((v) => v || undefined, z.iso.date("Elige una fecha").optional());
const importe = (pais: string) => numero("Escribe el importe", pais, 999_999_999_999).refine((n) => n > 0, "Mayor que cero");
const metodo = z.string().refine(esMetodo, "Elige cómo pagó");

export type EntradaDeuda = { clave: string; cliente?: string; nuevo?: ClienteNuevo; concepto: string; importe: string; moneda: string; emitida: string; vence: string };

export async function crearDeuda(_: Estado, entrada: EntradaDeuda): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const hoy = fechaEn(empresa.country);
  const r = z.object({
    clave: z.uuid(), cliente: z.uuid().optional(), nuevo: z.object(camposCliente).optional(), concepto: texto(1, 160, "Escribe de qué es la deuda"), importe: importe(empresa.country),
    moneda: z.string().length(3), emitida: z.iso.date("Elige una fecha").refine((v) => v <= hoy, "No puede ser una fecha futura"), vence: z.iso.date("Elige una fecha"),
  }).refine((d) => d.cliente || d.nuevo, { path: ["cliente"], message: "Elige quién te debe o crea al cliente" })
    .refine((d) => d.vence >= d.emitida, { path: ["vence"], message: "No puede ser anterior a la fecha de la deuda" }).safeParse(entrada);
  if (!r.success) {
    const errores: Record<string, string> = {};
    for (const i of r.error.issues) errores[i.path.join(".") || "general"] ??= i.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados. No se guardó nada todavía." };
  }
  const d = r.data;
  const { data, error } = await supabase.rpc("create_receivable", {
    p_org: empresa.id, p_key: d.clave,
    p_data: { customer_id: d.cliente ?? null, customer: !d.cliente && d.nuevo ? comoCliente(d.nuevo) : null, concept: d.concepto, amount: d.importe, currency: d.moneda, issued_on: d.emitida, due_on: d.vence },
  });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  redirect(`/dashboard/cobranzas/${data}`);
}

export async function registrarAbono(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const r = z.object({ id: z.uuid(), clave: z.uuid(), importe: importe(empresa.country), metodo, referencia: opcional(80), fecha: z.iso.date("Elige una fecha") }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const d = r.data;
  const { error } = await supabase.rpc("record_receivable_payment", {
    p_org: empresa.id, p_receivable: d.id, p_key: d.clave, p_amount: d.importe, p_method: d.metodo, p_reference: d.referencia ?? null, p_paid_on: d.fecha,
  });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Abono registrado." };
}

/** Un solo pago repartido entre todo lo que debe el cliente, desde lo que vence antes. */
export async function abonarCuenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const r = z.object({ cliente: z.uuid(), clave: z.uuid(), moneda: z.string().length(3), importe: importe(empresa.country), metodo, referencia: opcional(80), fecha: z.iso.date("Elige una fecha") }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const d = r.data;
  const { data, error } = await supabase.rpc("record_customer_payment", {
    p_org: empresa.id, p_customer: d.cliente, p_key: d.clave, p_currency: d.moneda, p_amount: d.importe, p_method: d.metodo, p_reference: d.referencia ?? null, p_paid_on: d.fecha,
  });
  if (error) return { ok: false, mensaje: error.message === "abono_excede" ? "Ese importe supera todo lo que debe este cliente en esa moneda. No se registró nada." : mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: `Pago de ${dinero(d.importe, d.moneda)} registrado${data > 1 ? ` y repartido en ${data} deudas` : ""}.` };
}

export async function anotarGestion(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const hoy = fechaEn(empresa.country);
  const futura = fecha.refine((v) => !v || v >= hoy, "Elige una fecha de hoy en adelante");
  const r = z.object({ id: z.uuid(), nota: texto(1, 500, "Escribe qué te respondió"), llamar: futura, vence: futura }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { error } = await supabase.rpc("add_collection_note", { p_org: empresa.id, p_receivable: r.data.id, p_note: r.data.nota, p_next_on: r.data.llamar ?? null, p_new_due: r.data.vence ?? null });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Gestión anotada." };
}

export async function anularAbono(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const { error } = await supabase.rpc("void_receivable_payment", { p_org: empresa.id, p_payment: z.uuid().parse(datos.get("id")), p_reason: String(datos.get("motivo") ?? "").slice(0, 300) });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Abono anulado." };
}

export async function cancelarDeuda(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const { error } = await supabase.rpc("cancel_receivable", { p_org: empresa.id, p_receivable: z.uuid().parse(datos.get("id")), p_reason: String(datos.get("motivo") ?? "").slice(0, 300) });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Deuda cancelada." };
}
