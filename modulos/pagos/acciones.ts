"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mensajeDe } from "@/lib/errores";
import { dentroDelLimite } from "@/lib/limite";
import { exigirEmpresa } from "@/lib/sesion";
import { clienteServicio } from "@/lib/supabase/servicio";
import { correo, fallo, valoresDe, type Estado } from "@/lib/validacion/comun";
import { cancelarSuscripcion, crearSuscripcion, PAGOS_ACTIVOS } from "./mercadopago";

const CAIDO = "Mercado Pago no respondió. No se hizo ningún cobro: vuelve a intentarlo en unos minutos.";

export async function contratar(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  const r = z.object({ plan: z.string().min(1).max(40), correo }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const servicio = clienteServicio();
  if (!PAGOS_ACTIVOS || !servicio) return { ok: false, mensaje: "El pago en línea todavía no está activo." };
  if (!(await dentroDelLimite("pago", 10, 10))) return { ok: false, mensaje: "Hiciste varios intentos seguidos. Espera unos minutos.", valores: valoresDe(datos) };
  const { data, error } = await supabase.rpc("start_checkout", { p_org: empresa.id, p_plan: r.data.plan });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const c = data as { id: string; amount: number; currency: string; plan: string; init_point: string | null };
  let enlace = c.init_point;
  if (!enlace) {
    try {
      const s = await crearSuscripcion({ id: c.id, importe: c.amount, moneda: c.currency, plan: c.plan, correo: r.data.correo });
      const g = await servicio.rpc("attach_checkout", { p_checkout: c.id, p_ref: s.id, p_init_point: s.enlace });
      // Sin la referencia guardada, el cobro llegaría sin dueño: mejor no seguir.
      if (g.error) throw new Error(`base_${g.error.code}`);
      enlace = s.enlace;
    } catch (e) {
      console.error("No se inició la suscripción", e instanceof Error ? e.message : e);
      return { ok: false, mensaje: CAIDO, valores: valoresDe(datos) };
    }
  }
  redirect(enlace);
}

export async function darDeBaja(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa, puedeGestionar } = await exigirEmpresa();
  const servicio = clienteServicio();
  if (!puedeGestionar) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }) };
  if (!PAGOS_ACTIVOS || !servicio) return { ok: false, mensaje: "El pago en línea no está activo. Escríbenos y lo cancelamos." };
  // La referencia sale de la base con los permisos de la persona, no del formulario.
  const { data } = await supabase.from("subscriptions").select("provider_ref").eq("org_id", empresa.id).eq("provider", "mercadopago").eq("id", z.uuid().parse(datos.get("id"))).maybeSingle();
  if (!data?.provider_ref) return { ok: false, mensaje: mensajeDe({ message: "no_encontrado" }) };
  try {
    await cancelarSuscripcion(data.provider_ref);
    const { error } = await servicio.rpc("sync_subscription", { p_ref: data.provider_ref, p_status: "canceled" });
    if (error) throw new Error(`base_${error.code}`);
  } catch {
    return { ok: false, mensaje: "No pudimos confirmar la baja con Mercado Pago. Vuelve a intentarlo o escríbenos." };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, mensaje: "Suscripción cancelada. No habrá más cobros y conservas el acceso hasta el fin del periodo pagado." };
}
