import "server-only";
import { clienteServicio } from "@/lib/supabase/servicio";
import { cancelarSuscripcion, consultarSuscripcion, PAGOS_ACTIVOS } from "./mercadopago";

/**
 * Deja a una empresa sin ningún cobro automático: suscripciones activas y enlaces de pago sin usar.
 * Lanza si Mercado Pago no confirma alguno: quien llama no debe seguir como si estuviera cancelado.
 * No comprueba permisos: hazlo antes.
 */
export async function cancelarCobros(org: string) {
  const db = clienteServicio();
  if (!db) throw new Error("sin_servicio");
  const [s, c] = await Promise.all([
    db.from("subscriptions").select("provider_ref").eq("org_id", org).eq("provider", "mercadopago").in("status", ["active", "past_due"]),
    db.from("checkouts").select("provider_ref").eq("org_id", org).in("status", ["pending", "authorized"]).not("provider_ref", "is", null),
  ]);
  if (s.error || c.error) throw new Error("base_lectura");
  const activas = new Set(s.data.map((x) => x.provider_ref as string)), refs = new Set([...s.data, ...c.data].map((x) => x.provider_ref as string).filter(Boolean));
  if (refs.size && !PAGOS_ACTIVOS) throw new Error("pagos_inactivos");
  for (const ref of refs) {
    try {
      if ((await consultarSuscripcion(ref)).status !== "cancelled") await cancelarSuscripcion(ref);
    } catch (e) {
      // Un enlace sin usar que ya no existe en nuestra cuenta no puede cobrar. Con una suscripción activa no se supone nada.
      if (activas.has(ref) || !(e instanceof Error) || e.message !== "mercadopago_404") throw e;
    }
    const { error } = await db.rpc("sync_subscription", { p_ref: ref, p_status: "canceled" });
    if (error) throw new Error(`base_${error.code}`);
  }
  return refs.size;
}
