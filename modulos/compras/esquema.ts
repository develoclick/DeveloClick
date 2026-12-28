import { z } from "zod";
import { leerNumero, numero, opcional, texto } from "@/lib/validacion/comun";
import { correoOpcional } from "@/modulos/cotizaciones/esquema";
import { esMetodo } from "@/modulos/ventas/metodos";

export type ProveedorNuevo = { nombre: string; ruc: string; contacto: string; telefono: string; correo: string };
/** `incluido` y `aparte`: el impuesto se recupera y no es costo. `sin`: todo lo pagado es costo. */
export type ModoImpuesto = "incluido" | "aparte" | "sin";
export type LineaCompra = { producto?: string; nombre: string; sku: string; codigo: string; unidad: string; cantidad: string; precio: string; /** Nuevo precio de venta. Vacío: no cambia. */ venta: string };
export type EntradaCompra = {
  clave: string; reintento?: boolean; proveedor?: string; nuevo?: ProveedorNuevo; documento: string; fecha: string; modo: ModoImpuesto; tasa: string; nota: string;
  pago: "todo" | "credito"; metodo: string; adelanto: string; referencia: string; vence: string; caja: boolean; lineas: LineaCompra[];
};

export const camposProveedor = { nombre: texto(2, 160, "Escribe el nombre del proveedor"), ruc: opcional(20), contacto: opcional(120), telefono: opcional(30), correo: correoOpcional };
export const comoProveedor = (p: { nombre: string; ruc?: string; contacto?: string; telefono?: string; correo?: string }) =>
  ({ name: p.nombre, tax_id: p.ruc ?? null, contact: p.contacto ?? null, phone: p.telefono ?? null, email: p.correo ?? null });

export function esquemaCompra(pais: string, hoy: string) {
  const obligatorio = (min: number, max: number, mensaje: string) =>
    z.preprocess((v) => (typeof v === "string" && v.trim() ? (leerNumero(v, pais) ?? NaN) : undefined), z.number({ error: mensaje }).min(min, mensaje).max(max, "Número demasiado grande"));
  return z.object({
    clave: z.uuid(), proveedor: z.uuid().optional(), nuevo: z.object(camposProveedor).optional(), documento: opcional(40), nota: opcional(500),
    fecha: z.iso.date("Elige una fecha").refine((v) => v <= hoy, "No puede ser una fecha futura"),
    modo: z.enum(["incluido", "aparte", "sin"]), tasa: numero("Escribe un porcentaje", pais, 100),
    pago: z.enum(["todo", "credito"]), metodo: z.string().refine(esMetodo, "Elige cómo pagaste"), adelanto: numero("Escribe el importe", pais), referencia: opcional(80), caja: z.boolean(),
    vence: z.preprocess((v) => v || undefined, z.iso.date("Elige una fecha").optional()),
    lineas: z.array(z.object({
      producto: z.uuid().optional(), nombre: texto(2, 160, "Escribe el nombre del producto"), sku: opcional(60), codigo: opcional(60), unidad: texto(1, 20, "Falta la unidad"),
      cantidad: obligatorio(0.001, 9_999_999, "Mayor que cero"), precio: obligatorio(0, 9_999_999_999, "Escribe cuánto te costó"),
      venta: z.preprocess((v) => (typeof v === "string" && v.trim() ? (leerNumero(v, pais) ?? NaN) : undefined), z.number({ error: "No es un número" }).min(0, "No puede ser negativo").max(9_999_999_999, "Número demasiado grande").optional()),
    })).min(1, "Agrega al menos un producto").max(200, "Máximo 200 líneas por compra"),
  }).superRefine((d, c) => {
    if (d.pago !== "credito") return;
    if (!d.proveedor && !d.nuevo) c.addIssue({ code: "custom", path: ["proveedor"], message: "Para dejar un saldo elige a quién le debes" });
    if (!d.vence || d.vence < d.fecha) c.addIssue({ code: "custom", path: ["vence"], message: "Elige hasta cuándo pagar, desde la fecha de la compra" });
  });
}
