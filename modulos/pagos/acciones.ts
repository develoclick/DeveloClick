"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { enviarCorreo } from "@/lib/correo";
import { mensajeDe } from "@/lib/errores";
import { dentroDelLimite } from "@/lib/limite";
import { exigirEmpresa } from "@/lib/sesion";
import { SITE_URL } from "@/lib/site";
import { clienteServicio } from "@/lib/supabase/servicio";
import { correo, fallo, valoresDe, type Estado } from "@/lib/validacion/comun";
import { cancelarSuscripcion, consultarSuscripcion, crearSuscripcion, PAGOS_ACTIVOS } from "./mercadopago";
import { CORREO_EQUIPO, DATOS_DE_PAGO } from "./manual";
import { MESES, METODOS_MANUALES } from "./opciones";

const CAIDO = "Mercado Pago no respondió. No se hizo ningún cobro: vuelve a intentarlo en unos minutos.";
const EN_CURSO = "Ya autorizaste este pago en Mercado Pago. Tu plan se activa cuando nos lo confirme: recarga la página en unos minutos.";

type Pedido = { id: string; amount: number; currency: string; plan: string; init_point: string | null };

/** Anula un enlace de pago sin usar. Si la persona ya lo autorizó no lo toca, para no cobrar dos veces. */
async function retirar(ref: string, servicio: NonNullable<ReturnType<typeof clienteServicio>>) {
  const { status } = await consultarSuscripcion(ref);
  if (status === "authorized") return "autorizada";
  if (status !== "cancelled") {
    try {
      await cancelarSuscripcion(ref);
    } catch {
      return "vigente"; // Sin confirmar la anulación se sigue con el mismo enlace.
    }
  }
  const { error } = await servicio.rpc("sync_subscription", { p_ref: ref, p_status: "canceled" });
  if (error) throw new Error(`base_${error.code}`);
  return "retirada";
}

export async function contratar(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  const r = z.object({ plan: z.string().min(1).max(40), correo }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const servicio = clienteServicio();
  if (!PAGOS_ACTIVOS || !servicio) return { ok: false, mensaje: "El pago en línea todavía no está activo." };
  if (!(await dentroDelLimite("pago", 10, 10))) return { ok: false, mensaje: "Hiciste varios intentos seguidos. Espera unos minutos.", valores: valoresDe(datos) };
  const iniciar = () => supabase.rpc("start_checkout", { p_org: empresa.id, p_plan: r.data.plan });
  const guardado = async (id: string) => {
    const { data, error } = await servicio.from("checkouts").select("provider_ref, init_point").eq("id", id).single();
    if (error) throw new Error(`base_${error.code}`);
    return data as { provider_ref: string; init_point: string };
  };
  let { data, error } = await iniciar();
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  let enlace: string;
  try {
    let c = data as Pedido;
    // El enlace anterior quedó atado al correo de entonces: se cancela y se pide otro.
    if (c.init_point && (await retirar((await guardado(c.id)).provider_ref, servicio)) === "autorizada") return { ok: false, mensaje: EN_CURSO, valores: valoresDe(datos) };
    if (c.init_point) {
      ({ data, error } = await iniciar());
      if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
      c = data as Pedido;
    }
    if (!c.init_point) {
      const s = await crearSuscripcion({ id: c.id, importe: c.amount, moneda: c.currency, plan: c.plan, correo: r.data.correo });
      const g = await servicio.rpc("attach_checkout", { p_checkout: c.id, p_ref: s.id, p_init_point: s.enlace });
      // Sin la referencia guardada, el cobro llegaría sin dueño: mejor no seguir.
      if (g.error) throw new Error(`base_${g.error.code}`);
    }
    // Se usa el enlace guardado: con dos envíos a la vez solo uno queda con dueño.
    enlace = (await guardado(c.id)).init_point;
  } catch (e) {
    const motivo = e instanceof Error ? e.message : e;
    console.error("No se inició la suscripción", motivo);
    if (motivo === "mercadopago_400") return { ok: false, mensaje: "Mercado Pago no aceptó los datos. No se hizo ningún cobro.", errores: { correo: "Revisa que sea el correo de tu cuenta de Mercado Pago" }, valores: valoresDe(datos) };
    return { ok: false, mensaje: CAIDO, valores: valoresDe(datos) };
  }
  redirect(enlace);
}

/** Yape, Plin o transferencia: deja constancia del pago. El plan lo activa el equipo en /admin. */
export async function informarPago(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  if (!DATOS_DE_PAGO.length) return { ok: false, mensaje: "Esta forma de pago no está activa." };
  const r = z.object({
    compra: z.string().regex(new RegExp(`^[a-z-]{1,40}:(${MESES.join("|")})$`), "Elige qué pagaste"), metodo: z.enum(Object.keys(METODOS_MANUALES) as (keyof typeof METODOS_MANUALES)[]),
    operacion: z.string().trim().min(4, "Escribe el número de operación").max(60),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const [plan, meses] = r.data.compra.split(":");
  const { data, error } = await supabase.rpc("report_payment", { p_org: empresa.id, p_plan: plan, p_months: Number(meses), p_method: r.data.metodo, p_reference: r.data.operacion });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const p = data as { amount: number; plan: string };
  await enviarCorreo({ para: CORREO_EQUIPO, asunto: `Pago por confirmar: ${empresa.name}`, texto: `${empresa.name} informó S/ ${p.amount} por ${METODOS_MANUALES[r.data.metodo]}, operación ${r.data.operacion}. Plan: ${p.plan}, ${meses} mes(es).\n\nConfírmalo solo cuando veas el dinero en tu cuenta:\n${SITE_URL}/admin` });
  revalidatePath("/dashboard/suscripcion");
  return { ok: true, mensaje: "Recibimos los datos. Activamos tu plan al confirmar el pago y te avisamos por correo." };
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
