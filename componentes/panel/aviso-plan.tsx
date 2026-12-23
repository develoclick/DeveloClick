import Link from "next/link";
import { fechaLarga } from "@/lib/formato";
import type { exigirEmpresa } from "@/lib/sesion";

type Contexto = Awaited<ReturnType<typeof exigirEmpresa>>;
const DIAS = 7;

/** Aviso en el panel cuando a la prueba, o a un plan pagado a mano, le queda una semana. */
export async function AvisoPlan({ c }: { c: Contexto }) {
  if (!c.puedeGestionar || !c.apps.length) return null;
  const { data } = await c.supabase.from("subscriptions").select("status, provider, current_period_end").eq("org_id", c.empresa.id).in("status", ["trialing", "active", "past_due", "canceled"]).order("current_period_end", { ascending: false }).limit(1);
  const s = data?.[0];
  if (!s || s.provider !== "manual") return null;
  // eslint-disable-next-line react-hooks/purity -- componente de servidor: se evalúa una vez por petición
  const quedan = Math.ceil((Date.parse(s.current_period_end) - Date.now()) / 86_400_000);
  if (quedan > DIAS || quedan <= 0) return null;
  return (
    <p role="status" className="mb-6 rounded-control border border-borde-fuerte bg-white px-4 py-3 text-[0.9375rem]">
      {s.status === "trialing" ? "Tu prueba" : "Tu plan"} termina el {fechaLarga(s.current_period_end)}. <Link href="/dashboard/suscripcion" className="text-rojo underline underline-offset-4">{s.status === "trialing" ? "Elegir plan" : "Renovar"}</Link>
    </p>
  );
}
