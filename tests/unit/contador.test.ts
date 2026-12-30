import { describe, expect, it } from "vitest";
import { armarReporte, mesElegido, meses, neto, rango, type Datos } from "@/modulos/contador/reporte";
import { redactarRechazo } from "@/modulos/facturacion/novedades";

const vacio: Datos = { documents: [], external: [], undocumented: [], returns: [], purchases: [] };
const doc = (d: Partial<Datos["documents"][number]> = {}): Datos["documents"][number] => ({ type: 2, series: "B001", number: 1, status: "accepted", issued_on: "2026-12-10", pdf_url: null, ref: null, code: "V-1", sale_id: "s", currency: "PEN", tax_rate: 18, subtotal: 100, tax: 18, total: 118, customer_name: null, customer_tax_id: null, replaced: true, ...d });

describe("reporte para el contador", () => {
  it("suma lo vigente, resta las notas de crédito y deja en cero lo anulado o rechazado", () => {
    const r = armarReporte({ ...vacio, documents: [doc(), doc({ type: 1, series: "F001", customer_name: "Peña", customer_tax_id: "20600695771" }), doc({ type: 3, series: "FC01", ref: "F001-1" }), doc({ number: 2, status: "voided" }), doc({ number: 3, status: "rejected" })] });
    expect(neto(r.ventasTotales)).toMatchObject([{ gravado: 100, igv: 18, total: 118 }]);
    expect(r.ventasTotales.map((t) => [t.concepto, t.total])).toEqual([["Facturas", 118], ["Boletas", 118], ["Notas de crédito", -118]]);
    expect(r.ventas.map((f) => f.total)).toEqual([118, 118, -118, 0, 0]);
    expect(r.ventas[1]).toMatchObject({ tipoDocumento: "RUC", documento: "20600695771" });
    expect(r.ventas[3].nota).toContain("118.00");
    expect(r.revisar).toEqual([]);
  });
  it("sin IGV va en su columna, y soles y dólares no se mezclan", () => {
    const externo = { document: "E001-5", code: "V-9", sale_id: "x", sold_on: "2026-12-11", currency: "USD", tax_rate: 18, subtotal: 10, tax: 1.8, total: 11.8, customer_name: null, customer_tax_id: null };
    const r = armarReporte({ ...vacio, documents: [doc({ tax_rate: 0, subtotal: 50, tax: 0, total: 50 })], external: [externo] });
    expect(r.ventas[0]).toMatchObject({ gravado: 0, sinIgv: 50, igv: 0 });
    expect(neto(r.ventasTotales).map((t) => [t.moneda, t.total])).toEqual([["PEN", 50], ["USD", 11.8]]);
  });
  it("dice qué revisar antes de enviarlo, y no repite lo ya reemplazado", () => {
    const r = armarReporte({
      documents: [doc({ status: "rejected", replaced: false }), doc({ status: "rejected" }), doc({ status: "pending" }), doc({ status: "sent" }), doc({ status: "error", replaced: false })], external: [],
      undocumented: [{ code: "V-2", sale_id: "b", sold_on: "2026-12-01", currency: "PEN", total: 30, customer_name: null }],
      returns: [{ code: "V-3", sale_id: "c", returned_on: "2026-12-02", currency: "PEN", total: 5 }],
      purchases: [{ code: "C-1", purchase_id: "p", bought_on: "2026-12-03", document: null, supplier_name: "Aceros", supplier_tax_id: "20600695771", currency: "PEN", tax_rate: 18, subtotal: 100, tax: 18, total: 118 }],
    });
    expect(r.revisar.map((x) => x.tema)).toEqual(["Rechazado por SUNAT", "Sin confirmar", "Falta la respuesta de SUNAT", "No se emitió", "Venta sin comprobante", "Devolución sin nota de crédito", "Compra incompleta"]);
    expect(r.revisar.at(-1)!.hacer).toBe("Falta el número de factura.");
    // Solo suma lo enviado: ni lo pendiente ni lo que no se emitió.
    expect(neto(r.ventasTotales)[0].total).toBe(118);
  });
  it("propone el último mes terminado y calcula su rango", () => {
    expect(meses("2027-01-05").slice(0, 3)).toEqual(["2027-01", "2026-12", "2026-11"]);
    expect(mesElegido(undefined, "2027-01-05")).toBe("2026-12");
    expect(mesElegido("2027-01", "2027-01-05")).toBe("2027-01");
    expect(mesElegido("1999-01'; drop", "2027-01-05")).toBe("2026-12");
    expect(rango("2028-02")).toEqual({ desde: "2028-02-01", hasta: "2028-02-29" });
  });
  it("el correo de rechazo dice cuál, por qué y dónde resolverlo", () => {
    const m = redactarRechazo("Bodega", [{ nombre: "Boleta B001-4", motivo: "DNI inválido", baja: false }], "https://x.test");
    expect(m.asunto).toBe("SUNAT no aceptó Boleta B001-4");
    expect(m.texto).toMatch(/rechazado, no tiene validez\. Motivo: DNI inválido[\s\S]*https:\/\/x\.test\/dashboard\/ventas\/comprobantes\?ver=pendientes/);
    expect(redactarRechazo("Bodega", [{ nombre: "Factura F001-1", motivo: null, baja: true }], "").texto).toContain("sigue vigente");
  });
});
