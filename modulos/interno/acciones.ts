"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { enviarCorreo } from "@/lib/correo";
import { mensajeDe } from "@/lib/errores";
import { fechaLarga } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { SITE_URL } from "@/lib/site";
import { fallo, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";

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
  revalidatePath("/admin", "layout");
  return { ok: true, mensaje: "Suscripción actualizada." };
}

export async function revisarPago(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirInterno();
  const r = z.object({ id: z.uuid(), decision: z.enum(["aprobar", "rechazar"]), motivo: opcional(200) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const ok = r.data.decision === "aprobar";
  const { data, error } = await supabase.rpc("review_payment", { p_report: r.data.id, p_approve: ok, p_reason: r.data.motivo ?? null });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const d = data as { email: string; company: string; until: string | null; reason: string | null };
  await enviarCorreo({
    para: d.email, asunto: ok ? "Confirmamos tu pago" : "No pudimos confirmar tu pago",
    texto: ok
      ? `Hola:\n\nConfirmamos el pago de ${d.company}. Tu plan está activo hasta el ${fechaLarga(d.until!)}.\n\n${SITE_URL}/dashboard\n\nDeveloClick`
      : `Hola:\n\nNo pudimos confirmar el pago de ${d.company}: ${d.reason}\n\nRevísalo y vuelve a informarlo aquí, o responde este correo:\n\n${SITE_URL}/dashboard/suscripcion\n\nDeveloClick`,
  });
  revalidatePath("/admin", "layout");
  return { ok: true, mensaje: "Listo." };
}

/** Borrado definitivo. La base exige que esté cerrada hace 30 días y que el nombre coincida. */
export async function borrarEmpresa(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirInterno();
  const r = z.object({ empresa: z.uuid(), nombre: texto(1, 120, "Escribe el nombre de la empresa") }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { data, error } = await supabase.rpc("admin_delete_organization", { p_org: r.data.empresa, p_name: r.data.nombre });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const d = data as { company: string; emails: string[] };
  await Promise.all(d.emails.map((para) => enviarCorreo({
    para, asunto: `Borramos los datos de ${d.company}`,
    texto: `Hola:\n\nTerminó el plazo de 30 días y borramos de forma definitiva los datos de ${d.company} en DeveloClick. Solo conservamos el nombre, el RUC y los pagos que nos hiciste.\n\nGracias por haberlo usado.\n\nDeveloClick`,
  })));
  revalidatePath("/admin", "layout");
  redirect("/admin/clientes");
}
