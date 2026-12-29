"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fechaEn } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import { exigirApp } from "@/lib/sesion";
import { fallo, numero, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { camposCliente, comoCliente, type ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import { esMetodo } from "@/modulos/ventas/metodos";

const refrescar = () => revalidatePath("/dashboard", "layout");
const CAMBIO = "Este link cambió mientras lo mirabas. Recarga la página.";
const explicar = (e: { code?: string; message?: string }) => (e.message === "estado_invalido" ? CAMBIO : mensajeDe(e));

export type EntradaLink = { clave: string; deuda?: string; cliente?: string; nuevo?: ClienteNuevo; concepto: string; importe: string; moneda: string; vence: string };

export async function crearLink(_: Estado, entrada: EntradaLink): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("links-de-pago");
  const hoy = fechaEn(empresa.country), tope = fechaEn(empresa.country, 365);
  const r = z.object({
    clave: z.uuid(), deuda: z.uuid().optional(), cliente: z.uuid().optional(), nuevo: z.object(camposCliente).optional(), concepto: texto(1, 160, "Escribe qué te están pagando"),
    importe: numero("Escribe el importe", empresa.country, 999_999_999_999).refine((n) => n > 0, "Mayor que cero"), moneda: z.string().length(3),
    vence: z.iso.date("Elige una fecha").refine((v) => v >= hoy, "Elige una fecha de hoy en adelante").refine((v) => v <= tope, "Como máximo un año"),
  }).safeParse(entrada);
  if (!r.success) {
    const errores: Record<string, string> = {};
    for (const i of r.error.issues) errores[i.path.join(".") || "general"] ??= i.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados. No se creó nada todavía." };
  }
  const d = r.data;
  const { data, error } = await supabase.rpc("create_payment_link", {
    p_org: empresa.id, p_key: d.clave,
    p_data: { concept: d.concepto, amount: d.importe, currency: d.moneda, expires_on: d.vence, receivable_id: d.deuda ?? null, customer_id: d.cliente ?? null, customer: !d.cliente && d.nuevo ? comoCliente(d.nuevo) : null },
  });
  if (error) return { ok: false, mensaje: error.message === "estado_invalido" ? "Esa deuda ya está pagada o cancelada." : mensajeDe(error) };
  refrescar();
  redirect(`/dashboard/links/${data}`);
}

export async function confirmarPago(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("links-de-pago");
  const r = z.object({ id: z.uuid(), metodo: z.string().refine((m) => esMetodo(m) && m !== "cash", "Elige cómo te pagó"), referencia: opcional(80), fecha: z.iso.date("Elige una fecha") }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { error } = await supabase.rpc("confirm_payment_link", { p_org: empresa.id, p_link: r.data.id, p_method: r.data.metodo, p_reference: r.data.referencia ?? null, p_paid_on: r.data.fecha });
  if (error) return { ok: false, mensaje: explicar(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Pago confirmado." };
}

const conMotivo = async (datos: FormData, rpc: "reject_link_report" | "cancel_payment_link", campo: "p_report" | "p_link", mensaje: string): Promise<Estado> => {
  const { supabase, empresa } = await exigirApp("links-de-pago");
  const { error } = await supabase.rpc(rpc, { p_org: empresa.id, [campo]: z.uuid().parse(datos.get("id")), p_reason: String(datos.get("motivo") ?? "").slice(0, 300) });
  if (error) return { ok: false, mensaje: explicar(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje };
};
export async function rechazarAviso(_: Estado, datos: FormData) { return conMotivo(datos, "reject_link_report", "p_report", "Aviso rechazado. Tu cliente verá el motivo."); }
export async function anularLink(_: Estado, datos: FormData) { return conMotivo(datos, "cancel_payment_link", "p_link", "Link anulado."); }

/** El mismo patrón que exige la base: cifras y letras, con espacios o guiones en medio. */
const NUMERO = /^[0-9A-Za-z][0-9A-Za-z -]{4,38}[0-9A-Za-z]$/;

export async function agregarCuenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("links-de-pago");
  const r = z.object({
    tipo: z.enum(["wallet", "transfer"], "Elige una opción"), nombre: texto(2, 40, "Ejemplo: Yape, BCP soles"), titular: texto(2, 120, "Escribe a nombre de quién está"),
    numero: texto(6, 40, "Escribe el número completo").regex(NUMERO, "Solo números, letras, espacios y guiones"),
    interbancario: opcional(40).refine((v) => !v || NUMERO.test(v), "Solo números, letras, espacios y guiones"), moneda: z.string().length(3),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const d = r.data;
  const { error } = await supabase.rpc("add_collection_account", {
    p_org: empresa.id, p_data: { method: d.tipo, label: d.nombre, holder: d.titular, number: d.numero, interbank: d.tipo === "transfer" ? (d.interbancario ?? null) : null, currency: d.moneda },
  });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Cuenta agregada. Ya aparece en tus links de esa moneda." };
}

export async function quitarCuenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("links-de-pago");
  const { error } = await supabase.rpc("archive_collection_account", { p_org: empresa.id, p_account: z.uuid().parse(datos.get("id")) });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  return { ok: true, mensaje: "Cuenta retirada." };
}
