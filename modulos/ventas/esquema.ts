import { z } from "zod";
import { opcional } from "@/lib/validacion/comun";
import { esquemaCotizacion, type ClienteNuevo, type LineaEntrada } from "@/modulos/cotizaciones/esquema";
import { leerNumero } from "@/lib/validacion/comun";
import { esMetodo } from "./metodos";

/** 1 factura, 2 boleta, como en SUNAT. */
export type TipoElegido = "" | "1" | "2";
export type PagoEntrada = { metodo: string; importe: string; referencia: string };
export type EntradaVenta = {
  /** `reintento`: ya se pulsó antes y no se sabe si llegó. */
  clave: string; reintento?: boolean; cotizacion?: string; cliente?: string; nuevo?: ClienteNuevo; moneda: string; impuesto: string; tasa: string; incluido: boolean; nota: string;
  /** Comprobante electrónico que se emite al registrar. Vacío: ninguno. */
  comprobante?: TipoElegido;
  /** Número de la boleta o factura hecha en otro sistema. */
  externo?: string;
  /** `completo`: un solo método por el total. `partes`: varios métodos o saldo al crédito. `link`: todo por cobrar, con un link de pago. */
  modo: "completo" | "partes" | "link"; /** Con link: hasta cuándo vale. */ vale?: string; /** Con link: emite ya, sin esperar el pago. */ emitirYa?: boolean; metodo: string; pagos: PagoEntrada[]; vence: string; lineas: LineaEntrada[];
};

const metodo = z.string().refine(esMetodo, "Elige cómo pagó");

export function esquemaVenta(pais: string, hoy: string) {
  const c = esquemaCotizacion(pais, hoy).shape;
  return z.object({
    clave: z.uuid(), cotizacion: z.uuid().optional(), cliente: c.cliente, nuevo: c.nuevo, moneda: c.moneda, impuesto: c.impuesto, tasa: c.tasa, incluido: c.incluido, lineas: c.lineas,
    nota: opcional(500), comprobante: z.enum(["", "1", "2"]).default(""), externo: opcional(40), emitirYa: z.boolean().default(false), modo: z.enum(["completo", "partes", "link"]), metodo,
    pagos: z.array(z.object({
      metodo, referencia: opcional(80),
      importe: z.string().transform((v) => leerNumero(v, pais) ?? NaN).pipe(z.number({ error: "Escribe el importe" }).min(0.01, "Mayor que cero").max(999_999_999_999, "Número demasiado grande")),
    })).max(10),
    vence: z.preprocess((v) => v || undefined, z.iso.date("Elige una fecha").refine((v) => v >= hoy, "Elige una fecha de hoy en adelante").optional()),
  });
}
