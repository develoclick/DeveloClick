import { writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { expect, it, vi } from "vitest";
import type { Cotizacion, Linea } from "@/modulos/cotizaciones/datos";

vi.mock("server-only", () => ({}));
const { crearPdf } = await import("@/modulos/cotizaciones/pdf");
const { crearNota } = await import("@/modulos/ventas/nota");
const emisor = { name: "Ferretería de ejemplo", tax_id: "20123456786", country: "PE", currency: "PEN", phone: "900 000 000", address: "Av. Ejemplo 123, Lima" };
const cliente = { name: "Constructora Peña 🏗", tax_id: "20100000001", contact: "Rosa", phone: "911 111 111", email: "rosa@ejemplo.test", address: "Jr. Prueba 45" };
const linea = (i: number) => ({ product_id: null, sku: `SKU-${i}`, description: `Producto de prueba número ${i} con una descripción larga que ocupa dos renglones`, unit: "unidad", quantity: 2, unit_price: 10.5, discount: i % 3 ? 0 : 10, total: 21 }) as unknown as Linea;
const base = { code: "COT-000001", subtotal: 100, tax: 18, total: 118, currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, created_at: "2026-12-22T15:00:00Z" };
const guardar = (n: string, b: Uint8Array) => { if (process.env.SALIDA_PDF) writeFileSync(`${process.env.SALIDA_PDF}/${n}.pdf`, b); };

it("cotización: varias hojas y título", async () => {
  const b = await crearPdf({ ...base, state: "sent", sent_at: base.created_at, valid_until: "2027-01-06", subject: "Obra", terms: "Pago al contado." } as unknown as Cotizacion, Array.from({ length: 30 }, (_, i) => linea(i)), cliente as never, emisor as never, null);
  guardar("cotizacion", b);
  const d = await PDFDocument.load(b);
  expect(d.getPageCount()).toBeGreaterThan(1);
  expect(d.getTitle()).toBe("Cotización COT-000001");
});

const venta = { ...base, code: "V-000001", status: "completed", credit: 58, customer_data: cliente, voided_at: null, note: "nota interna" };
it("nota de venta: con cliente y crédito, sin cliente y anulada", async () => {
  const nota = (v: object, l = [linea(1), linea(3)]) => crearNota({ ...venta, ...v } as never, l as never, [{ id: 1, method: "wallet", amount: 60, reference: null }], "2027-01-06", emisor as never, null);
  const credito = await nota({});
  guardar("nota", credito);
  guardar("nota-anulada", await nota({ status: "voided", voided_at: "2026-12-23T15:00:00Z", customer_data: null, credit: 0, tax_included: false }));
  expect((await PDFDocument.load(credito)).getTitle()).toBe("Nota de venta V-000001");
  expect((await PDFDocument.load(await nota({}, Array.from({ length: 40 }, (_, i) => linea(i))))).getPageCount()).toBeGreaterThan(1);
});
