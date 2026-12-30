import { describe, expect, it } from "vitest";
import { resumenComprobante, type DocumentoBreve } from "@/modulos/facturacion/resumen";

const venta = { status: "completed", collection: "paid", external_document: null, pending_document: null } as const;
const doc = (d: Partial<DocumentoBreve> = {}): DocumentoBreve => ({ id: "a", sale_id: "v", ref_id: null, type: 2, series: "B001", number: 1, is_demo: false, status: "accepted", created_at: "2026-12-29T10:00:00Z", ...d });

describe("comprobante de una venta en la lista", () => {
  it("dice cuál tiene y solo detalla lo que hay que mirar", () => {
    expect(resumenComprobante(venta, [doc()])).toMatchObject({ texto: "Boleta B001-1", detalle: undefined });
    expect(resumenComprobante(venta, [doc({ type: 1, series: "F001", status: "sent", is_demo: true })])).toMatchObject({ texto: "Factura F001-1", detalle: "De prueba, falta SUNAT" });
    expect(resumenComprobante(venta, [doc({ status: "rejected" })])).toMatchObject({ detalle: "Rechazado por SUNAT", clase: "text-rojo" });
  });
  it("elige el que vale: real antes que prueba, vigente antes que rechazado", () => {
    expect(resumenComprobante(venta, [doc({ is_demo: true, number: 9, created_at: "2026-12-30T10:00:00Z" }), doc({ status: "rejected", number: 1 }), doc({ number: 2 })]).texto).toBe("Boleta B001-2");
    expect(resumenComprobante(venta, [doc(), doc({ id: "n", ref_id: "a", type: 3, series: "BC01" })])).toMatchObject({ texto: "Boleta B001-1", detalle: "Anulado con nota de crédito" });
  });
  it("sin comprobante, explica por qué si se sabe", () => {
    expect(resumenComprobante(venta)).toEqual({ texto: "Sin comprobante", clase: "text-gris" });
    expect(resumenComprobante({ ...venta, collection: "waiting", pending_document: 2 }).detalle).toBe("Boleta al confirmar el pago");
    expect(resumenComprobante({ ...venta, pending_document: 1 })).toMatchObject({ detalle: "Falta emitir la factura", clase: "text-rojo" });
    expect(resumenComprobante({ ...venta, status: "voided", collection: "voided", pending_document: 2 }).detalle).toBeUndefined();
  });
  it("el de otro sistema cuenta, aunque haya una prueba", () => {
    expect(resumenComprobante({ ...venta, external_document: "E001-7" }, [doc({ is_demo: true })])).toMatchObject({ texto: "E001-7", detalle: "De otro sistema" });
  });
});
