import "server-only";
import writeXlsxFile from "write-excel-file/node";
import { fechaCorta } from "@/lib/formato";
import type { ReporteContador } from "./datos";
import { neto, nombreMes, type Total } from "./reporte";

type Estilo = { fontWeight?: "bold"; backgroundColor?: string };
type C = (({ value: string; type: typeof String } | { value: number; type: typeof Number } | { value: Date; type: typeof Date }) & Estilo & { format?: string }) | null;
const t = (value: string | null, extra: Estilo = {}): C => (value ? { value, type: String, ...extra } : null);
const n = (value: number, extra: Estilo = {}): C => ({ value, type: Number, format: "#,##0.00", ...extra });
const entero = (value: number | null): C => (value === null ? null : { value, type: Number, format: "0" });
const f = (iso: string): C => ({ value: new Date(`${iso}T00:00:00Z`), type: Date, format: "dd/mm/yyyy" });
const negrita = { fontWeight: "bold" as const };
const titulos = (xs: string[]) => xs.map((x) => t(x, { ...negrita, backgroundColor: "#E8EBF0" }));
const anchos = (...w: number[]) => w.map((width) => ({ width }));

export async function excelContador(r: ReporteContador) {
  const fila = (x: Total, extra: Estilo = {}): C[] => [t(x.concepto, extra), t(x.moneda, extra), { ...entero(x.cantidad)!, ...extra }, n(x.gravado, extra), n(x.sinIgv, extra), n(x.igv, extra), n(x.total, extra)];
  const bloque = (xs: Total[], conTotal: boolean) => [...xs.map((x) => fila(x)), ...(conTotal ? neto(xs).map((x) => fila(x, negrita)) : [])];
  const cab = titulos(["Concepto", "Moneda", "Cantidad", "Base gravada", "Exonerado o inafecto", "IGV", "Total"]);
  const resumen: C[][] = [
    [t(`Reporte para el contador: ${nombreMes(r.mes)}`, negrita)],
    [t(r.empresa.name)], [t(r.empresa.tax_id ? `RUC ${r.empresa.tax_id}` : "RUC sin registrar en DeveloClick")],
    [t(`Generado el ${fechaCorta(r.hoy)}${r.abierto ? ". El mes todavía no termina." : "."}`)], [],
    [t("Ventas con comprobante", negrita)], cab, ...bloque(r.ventasTotales, true), [],
    [t("Compras registradas", negrita)], ...(r.conCompras ? [cab, ...bloque(r.comprasTotales, false)] : [[t("No incluidas: quien descargó este archivo no puede ver las compras.")]]), [],
    [t(`Por revisar: ${r.revisar.length}. El detalle está en su hoja.`, negrita)], [],
    [t("Es un resumen de lo registrado en DeveloClick. No es un registro oficial de SUNAT ni reemplaza al SIRE.")],
    [t("No incluye lo emitido directamente en el panel de Nubefact ni las compras que no se anotaron.")],
    [t("Los comprobantes van por su fecha de emisión; las compras, por su fecha de compra.")],
  ];
  const ventas: C[][] = [
    titulos(["Fecha", "Comprobante", "Serie", "Número", "Documento", "N.º de documento", "Cliente", "Moneda", "IGV %", "Base gravada", "Exonerado o inafecto", "IGV", "Total", "Estado", "Modifica a", "Venta", "Observación", "PDF"]),
    ...r.ventas.map((x) => [f(x.fecha), t(x.comprobante), t(x.serie), entero(x.numero), t(x.tipoDocumento), t(x.documento), t(x.cliente), t(x.moneda), n(x.tasa), n(x.gravado), n(x.sinIgv), n(x.igv), n(x.total), t(x.estado), t(x.modifica), t(x.venta), t(x.nota), t(x.pdf)]),
  ];
  const compras: C[][] = [
    titulos(["Fecha", "Proveedor", "RUC", "Factura o guía", "Moneda", "IGV %", "Base", "IGV", "Total", "Compra"]),
    ...r.compras.map((x) => [f(x.fecha), t(x.proveedor), t(x.ruc), t(x.comprobante), t(x.moneda), n(x.tasa), n(x.base), n(x.igv), n(x.total), t(x.compra)]),
  ];
  const revisar: C[][] = [titulos(["Qué pasa", "Fecha", "Cuál", "Moneda", "Importe", "Qué hacer"]), ...r.revisar.map((x) => [t(x.tema), f(x.fecha), t(x.que), t(x.moneda), n(x.importe), t(x.hacer)])];
  const buffer = await writeXlsxFile([
    { sheet: "Resumen", data: resumen, columns: anchos(30, 10, 10, 16, 20, 14, 16) },
    { sheet: "Ventas", data: ventas, stickyRowsCount: 1, columns: anchos(12, 18, 12, 10, 12, 18, 34, 9, 8, 14, 20, 12, 14, 22, 14, 12, 40, 40) },
    ...(r.conCompras ? [{ sheet: "Compras", data: compras, stickyRowsCount: 1, columns: anchos(12, 34, 16, 18, 9, 8, 14, 12, 14, 12) }] : []),
    { sheet: "Por revisar", data: revisar, stickyRowsCount: 1, columns: anchos(30, 12, 40, 9, 14, 64) },
  ]).toBuffer();
  return new Uint8Array(buffer);
}
