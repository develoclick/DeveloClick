"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mensajeDe } from "@/lib/errores";
import { exigirInterno } from "@/lib/sesion";
import { fallo, opcional, valoresDe, type Estado } from "@/lib/validacion/comun";

const fecha = z.preprocess((v) => v || undefined, z.iso.date("Fecha inválida").optional());

export async function guardarLead(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirInterno();
  const r = z.object({ id: z.uuid(), estado: z.enum(["nuevo", "contactado", "demo", "propuesta", "ganado", "perdido"]), accion: opcional(200), fecha, notas: opcional(4000) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { data, error } = await supabase.from("leads")
    .update({ status: r.data.estado, next_action: r.data.accion ?? null, next_action_on: r.data.fecha ?? null, notes: r.data.notas ?? null, updated_at: new Date().toISOString() })
    .eq("id", r.data.id).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "no_encontrado" }), valores: valoresDe(datos) };
  revalidatePath("/admin/leads");
  return { ok: true, mensaje: "Guardado." };
}

export async function activarPlan(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirInterno();
  const r = z.object({
    empresa: z.uuid(), plan: z.string().min(1).max(40), estado: z.enum(["active", "past_due", "canceled", "expired"]), hasta: z.iso.date("Elige la fecha de fin"),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { error } = await supabase.rpc("admin_set_subscription", { p_org: r.data.empresa, p_plan: r.data.plan, p_status: r.data.estado, p_until: `${r.data.hasta}T23:59:59-05:00` });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  revalidatePath("/admin/clientes");
  return { ok: true, mensaje: "Suscripción actualizada." };
}
