"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mensajeDe } from "@/lib/errores";
import { exigirApp } from "@/lib/sesion";
import { fallo, leerNumero, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";

/** A diferencia de otros importes, aquí un campo vacío no vale cero: hay que contar. */
const importe = (pais: string, minimo = 0) => z.preprocess((v) => (typeof v === "string" && v.trim() ? (leerNumero(v, pais) ?? NaN) : undefined),
  z.number({ error: "Escribe el importe" }).min(minimo, minimo ? "Mayor que cero" : "No puede ser negativo").max(999_999_999_999, "Demasiado grande"));

export async function abrirCaja(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const r = z.object({ inicial: importe(empresa.country) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { error } = await supabase.rpc("open_cash", { p_org: empresa.id, p_amount: r.data.inicial });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, mensaje: "Caja abierta." };
}

export async function moverCaja(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const r = z.object({ clave: z.uuid(), tipo: z.enum(["in", "out"]), importe: importe(empresa.country, 0.01), motivo: texto(3, 160, "Escribe para qué fue") }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const d = r.data;
  const { error } = await supabase.rpc("add_cash_movement", { p_org: empresa.id, p_key: d.clave, p_type: d.tipo, p_amount: d.importe, p_reason: d.motivo });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  revalidatePath("/dashboard/caja");
  return { ok: true, mensaje: d.tipo === "out" ? "Salida anotada." : "Ingreso anotado." };
}

export async function cerrarCaja(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const r = z.object({ id: z.uuid(), contado: importe(empresa.country), nota: opcional(300) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { error } = await supabase.rpc("close_cash", { p_org: empresa.id, p_session: r.data.id, p_counted: r.data.contado, p_note: r.data.nota ?? null });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, mensaje: "Caja cerrada." };
}
