import "server-only";
import { SITE_EMAIL } from "./site";

export const CORREO_ACTIVO = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Envía con Resend. Sin credenciales devuelve false: nunca finge un envío.
 *  Las respuestas llegan al correo de contacto: el remitente no tiene buzón. */
export async function enviarCorreo(m: { para: string; asunto: string; texto: string }): Promise<boolean> {
  if (!CORREO_ACTIVO) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [m.para], reply_to: SITE_EMAIL, subject: m.asunto, text: m.texto }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("Resend respondió", r.status);
    return r.ok;
  } catch (e) {
    console.error("Resend no disponible", e instanceof Error ? e.message : e);
    return false;
  }
}
