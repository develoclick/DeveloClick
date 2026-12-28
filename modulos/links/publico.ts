"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { enviarCorreo } from "@/lib/correo";
import { dinero } from "@/lib/formato";
import { dentroDelLimite } from "@/lib/limite";
import { SITE_URL } from "@/lib/site";
import { clienteServicio } from "@/lib/supabase/servicio";
import { fallo, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { esToken } from "./datos";

const MENSAJES: Record<string, string> = {
  aviso_en_revision: "Ya hay un aviso en revisión para este pago. El negocio lo está comprobando.",
  link_no_vigente: "Este link ya no está vigente. Recarga la página y consulta con el negocio.",
  limite_avisos: "Este link ya recibió demasiados avisos. Escríbele directamente al negocio.",
  cuenta_no_vigente: "El negocio cambió sus cuentas. Recarga la página para ver las actuales.",
};

/** Lo usa alguien sin cuenta. Solo deja un aviso: no marca el link como pagado. */
export async function avisarPago(_: Estado, datos: FormData): Promise<Estado> {
  const token = String(datos.get("token") ?? "");
  if (!(await dentroDelLimite("aviso-pago", 8, 15))) return { ok: false, mensaje: "Demasiados intentos. Espera unos minutos.", valores: valoresDe(datos) };
  const r = z.object({
    cuenta: z.uuid("Elige a dónde pagaste"), nombre: texto(2, 120, "Escribe tu nombre"),
    operacion: texto(4, 40, "Cópialo de tu constancia: al menos 4 cifras").regex(/^[0-9A-Za-z -]+$/, "Solo números, letras y guiones").refine((v) => v.replace(/\s/g, "").length >= 4, "Al menos 4 cifras"),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const db = esToken(token) ? clienteServicio() : null;
  if (!db) return { ok: false, mensaje: MENSAJES.link_no_vigente };
  const { data, error } = await db.rpc("report_link_payment", { p_token: token, p_account: r.data.cuenta, p_payer: r.data.nombre, p_reference: r.data.operacion });
  if (error) {
    if (!MENSAJES[error.message]) console.error("report_link_payment", error.code, error.message);
    return { ok: false, mensaje: MENSAJES[error.message] ?? "No se pudo enviar el aviso. Inténtalo otra vez.", valores: valoresDe(datos) };
  }
  const a = data as { link: string; concept: string; amount: number; currency: string; account: string; reference: string; company: string; email: string | null };
  if (a.email) after(() => enviarCorreo({
    para: a.email!, asunto: `Pago por confirmar: ${dinero(a.amount, a.currency)}`,
    texto: `Hola:\n\n${r.data.nombre} avisó que pagó ${dinero(a.amount, a.currency)} a ${a.company} por «${a.concept}».\n\nCuenta: ${a.account}\nOperación: ${a.reference}\n\nTodavía no está confirmado. Comprueba en tu banco o billetera que el dinero llegó y luego confírmalo aquí:\n${SITE_URL}/dashboard/links/${a.link}\n\nDeveloClick`,
  }));
  revalidatePath(`/pagar/${token}`);
  return { ok: true };
}
