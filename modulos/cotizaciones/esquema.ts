import { z } from "zod";
import { leerNumero, numero, opcional, texto } from "@/lib/validacion/comun";

/** Lo que envía el formulario: todo texto, tal como se escribió. */
export type LineaEntrada = { producto?: string; sku?: string; descripcion: string; unidad: string; cantidad: string; precio: string; descuento: string };
export type ClienteNuevo = { nombre: string; ruc: string; contacto: string; correo: string; telefono: string; direccion: string };
export type EntradaCotizacion = {
  id?: string; cliente?: string; nuevo?: ClienteNuevo; asunto: string; moneda: string; impuesto: string; tasa: string; incluido: boolean;
  vence: string; condiciones: string; lineas: LineaEntrada[];
};

export const correoOpcional = opcional(254).pipe(z.email("Revisa el correo: parece incompleto").optional());

export const camposCliente = {
  nombre: texto(2, 160, "Escribe el nombre del cliente"),
  ruc: opcional(20), contacto: opcional(120), correo: correoOpcional, telefono: opcional(30), direccion: opcional(200),
};

export const comoCliente = (c: { nombre: string; ruc?: string; contacto?: string; correo?: string; telefono?: string; direccion?: string }) =>
  ({ name: c.nombre, tax_id: c.ruc ?? null, contact: c.contacto ?? null, email: c.correo ?? null, phone: c.telefono ?? null, address: c.direccion ?? null });

export function esquemaCotizacion(pais: string, hoy: string) {
  const obligatorio = (min: number, max: number, mensaje: string) =>
    z.preprocess((v) => (typeof v === "string" && v.trim() ? (leerNumero(v, pais) ?? NaN) : undefined), z.number({ error: mensaje }).min(min, mensaje).max(max, "Número demasiado grande"));
  return z.object({
    id: z.uuid().optional(),
    cliente: z.uuid().optional(),
    nuevo: z.object(camposCliente).optional(),
    asunto: opcional(160),
    moneda: z.string().length(3),
    impuesto: texto(1, 20, "Escribe el nombre del impuesto"),
    tasa: numero("Escribe un porcentaje", pais, 100),
    incluido: z.boolean(),
    vence: z.iso.date("Elige una fecha").refine((v) => v >= hoy, "Elige una fecha de hoy en adelante"),
    condiciones: opcional(2000),
    lineas: z.array(z.object({
      producto: z.uuid().optional(),
      sku: opcional(60),
      descripcion: texto(1, 300, "Describe lo que cotizas"),
      unidad: texto(1, 20, "Falta la unidad"),
      cantidad: obligatorio(0.001, 9_999_999, "Mayor que cero"),
      precio: obligatorio(0, 9_999_999_999, "Escribe el precio"),
      descuento: numero("De 0 a 100", pais, 100),
    })).min(1, "Agrega al menos una línea").max(200, "Máximo 200 líneas por cotización"),
  }).refine((d) => d.cliente || d.nuevo, { path: ["cliente"], message: "Elige un cliente o crea uno nuevo" });
}
