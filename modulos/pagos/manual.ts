import "server-only";
import { SITE_EMAIL } from "@/lib/site";

/**
 * Datos para pagar por Yape o transferencia, separados por «|».
 * Solo se muestran a quien administra una empresa. Vacío: no aparece esta forma de pago.
 */
export const DATOS_DE_PAGO = (process.env.DATOS_DE_PAGO ?? "").split("|").map((x) => x.trim()).filter(Boolean);
/** Dónde recibe el equipo los avisos de altas y pagos. */
export const CORREO_EQUIPO = process.env.AVISOS_EMAIL || SITE_EMAIL;
