import "server-only";
import { CORREO_ACTIVO, enviarCorreo } from "@/lib/correo";
import { fechaLarga } from "@/lib/formato";
import { SITE_URL } from "@/lib/site";
import { clienteServicio } from "@/lib/supabase/servicio";

export type Aviso = { org_id: string; company: string; kind: "por_vencer" | "vencido"; trial: boolean; period_end: string; emails: string[] | null };

export function redactar(a: Aviso) {
  const que = a.trial ? "Tu prueba" : "Tu plan", f = fechaLarga(a.period_end), enlace = `${SITE_URL}/dashboard/suscripcion`;
  return a.kind === "por_vencer"
    ? { asunto: `${que} de DeveloClick termina el ${f}`, texto: `Hola:\n\n${que} para ${a.company} termina el ${f}. Para seguir sin interrupciones, elige tu plan aquí:\n\n${enlace}\n\nSi no continúas, no se cobra nada y tus datos no se borran por eso. Si tienes dudas, responde este correo.\n\nDeveloClick` }
    : { asunto: `${que} de DeveloClick terminó`, texto: `Hola:\n\n${que} para ${a.company} terminó el ${f}. Tus datos siguen guardados y vuelves a usarlos al activar un plan:\n\n${enlace}\n\nSi no era lo que buscabas, responde este correo y cuéntanos qué faltó.\n\nDeveloClick` };
}

/**
 * Envía los avisos pendientes. Se reserva cada uno antes de enviar, para no
 * repetirlo si la tarea corre dos veces, y se libera si el correo falla.
 */
export async function enviarAvisos() {
  const db = clienteServicio();
  if (!db || !CORREO_ACTIVO) return { activo: false, enviados: 0, fallidos: 0 };
  const { data, error } = await db.rpc("due_notices");
  if (error) throw new Error(`base_${error.code}`);
  let enviados = 0, fallidos = 0;
  for (const a of data as Aviso[]) {
    const clave = { org_id: a.org_id, kind: a.kind, period_end: a.period_end };
    if (!a.emails?.length || (await db.from("billing_notices").insert(clave)).error) continue;
    const r = await Promise.all(a.emails.map((para) => enviarCorreo({ para, ...redactar(a) })));
    if (r.some(Boolean)) enviados++;
    else {
      fallidos++;
      await db.from("billing_notices").delete().eq("org_id", a.org_id).eq("kind", a.kind).eq("period_end", a.period_end);
    }
  }
  return { activo: true, enviados, fallidos };
}
