import { describe, expect, it, vi } from "vitest";
import { armar, esElMismo, estadoBaja, estadoDe, impedimento, repartir, rucValido, type VentaFacturable } from "@/modulos/facturacion/comprobante";

vi.mock("server-only", () => ({}));

const linea = (o: Partial<VentaFacturable["lineas"][0]>) => ({ product_id: null, sku: "001", description: "DETALLE", unit: "unidad", quantity: 1, unit_price: 590, discount: 0, total: 590, ...o });
const cliente = { name: "NUBEFACT SA", tax_id: "20600695771", address: "CALLE LIBERTAD 116", email: null };
/** «FACTURA 1 GRAVADA» de los ejemplos oficiales: 500 + 5 × 20, más IGV. */
const oficial: VentaFacturable = { tax_rate: 18, tax_included: true, subtotal: 600, tax: 108, total: 708, cliente, lineas: [linea({ product_id: "p" }), linea({ unit: "servicio", quantity: 5, unit_price: 23.6, total: 118 })] };
const F = { tipo: 1 as const, serie: "F001", numero: 7, fecha: "2026-11-04" };

describe("JSON de Nubefact", () => {
  it("reproduce los importes de los ejemplos oficiales", () => {
    const j = armar(F, oficial, 8);
    expect(j).toMatchObject({ tipo_de_comprobante: 1, cliente_tipo_de_documento: "6", fecha_de_emision: "04-11-2026", moneda: 1, porcentaje_de_igv: "18.00", total_gravada: "600.00", total_igv: "108.00", total: "708.00", total_descuento: "" });
    expect(j.items).toMatchObject([
      { unidad_de_medida: "NIU", valor_unitario: "500", precio_unitario: "590", subtotal: "500.00", tipo_de_igv: 1, igv: "90.00", total: "590.00" },
      { unidad_de_medida: "ZZ", cantidad: "5", valor_unitario: "20", precio_unitario: "23.6", subtotal: "100.00", igv: "18.00", total: "118.00" },
    ]);
    expect(j).not.toHaveProperty("venta_al_credito");
  });

  it("«FACTURA 8 DESCUENTO POR ITEM»: 200 de descuento antes de IGV", () => {
    const j = armar(F, { ...oficial, subtotal: 400, tax: 72, total: 472, lineas: [linea({ discount: 40, total: 354 }), linea({ quantity: 5, unit_price: 23.6, total: 118 })] }, 8);
    expect(j).toMatchObject({ total_descuento: "200.00", total_gravada: "400.00", total: "472.00" });
    expect(j.items[0]).toMatchObject({ valor_unitario: "500", descuento: "200.00", subtotal: "300.00", igv: "54.00", total: "354.00" });
  });

  it("dice la presentación solo si no es la unidad del producto", () => {
    const j = armar(F, { ...oficial, lineas: [linea({ product_id: "p", description: "Clavo", unit: "caja", factor: 25 }), linea({ product_id: "p", description: "Clavo", unit: "kilo", factor: 1 })] }, 8);
    expect(j.items.map((i) => i.descripcion)).toEqual(["Clavo (caja)", "Clavo"]);
  });

  it("al crédito informa la cuota; en boleta o si vence hoy, no", () => {
    const v = { ...oficial, credito: { importe: 208, vence: "2026-12-04" } };
    expect(armar(F, v, 8)).toMatchObject({ medio_de_pago: "credito", fecha_de_vencimiento: "04-12-2026", venta_al_credito: [{ cuota: 1, fecha_de_pago: "04-12-2026", importe: "208.00" }] });
    expect(armar({ ...F, tipo: 2, serie: "B001" }, v, 8)).not.toHaveProperty("venta_al_credito");
    expect(armar(F, { ...v, credito: { importe: 208, vence: F.fecha } }, 8)).not.toHaveProperty("venta_al_credito");
  });

  it("sin impuesto va como exonerada o inafecta, según la empresa", () => {
    const v = { ...oficial, tax_rate: 0, subtotal: 708, tax: 0 };
    expect(armar(F, v, 8)).toMatchObject({ total_exonerada: "708.00", total_gravada: "", total_inafecta: "", items: [{ tipo_de_igv: 8, igv: "0.00", valor_unitario: "590" }, {}] });
    expect(armar(F, v, 9)).toMatchObject({ total_inafecta: "708.00", total_exonerada: "" });
  });

  it("la nota de crédito señala el comprobante que anula", () => {
    expect(armar({ ...F, tipo: 3, serie: "FC01", motivo: "Devolución", modifica: { tipo: 1, serie: "F001", numero: 7 } }, oficial, 8)).toMatchObject({
      tipo_de_nota_de_credito: 1, documento_que_se_modifica_tipo: 1, documento_que_se_modifica_serie: "F001", documento_que_se_modifica_numero: 7, observaciones: "Devolución",
    });
  });

  it("la suma de las líneas siempre coincide con los totales", () => {
    let s = 7;
    const azar = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 500; k++) {
      const incluido = k % 2 === 0;
      const lineas = Array.from({ length: 1 + Math.floor(azar() * 12) }, () => linea({ total: Math.round(azar() * 9000 + 1) / 100 }));
      const suma = lineas.reduce((t, l) => t + Math.round(l.total * 100), 0);
      const sub = incluido ? Math.round(suma / 1.18) : suma, igv = incluido ? suma - sub : Math.round(suma * 0.18);
      const f = repartir({ tax_rate: 18, tax_included: incluido, subtotal: sub / 100, tax: igv / 100, lineas });
      expect([f.reduce((t, x) => t + x.base, 0), f.reduce((t, x) => t + x.igv, 0)]).toEqual([sub, igv]);
      expect(f.every((x) => x.base >= 0 && x.igv >= -6)).toBe(true);
    }
  });
});

describe("antes de emitir", () => {
  it("comprueba el dígito del RUC", () => {
    expect(rucValido("20600695771")).toBe(true);
    for (const r of ["20600695772", "2060069577", "99600695771", "", "abcdefghijk"]) expect(rucValido(r)).toBe(false);
  });
  it("factura pide RUC y dirección; boleta pide documento desde S/ 700", () => {
    expect(impedimento(1, oficial, "2026-12-29")).toBeNull();
    expect(impedimento(1, { ...oficial, cliente: { ...cliente, tax_id: "41920371" } }, "2026-12-29")).toContain("RUC");
    expect(impedimento(1, { ...oficial, cliente: { ...cliente, address: null } }, "2026-12-29")).toContain("dirección");
    expect(impedimento(1, { ...oficial, cliente: null }, "2026-12-29")).toContain("RUC");
    expect(impedimento(2, { ...oficial, cliente: null }, "2026-12-29")).toContain("700");
    expect(impedimento(2, { ...oficial, cliente: null, total: 699.99 }, "2026-12-29")).toBeNull();
    expect(impedimento(2, { ...oficial, cliente: { ...cliente, tax_id: "41920371" } }, "2026-12-29")).toBeNull();
    expect(impedimento(2, { ...oficial, lineas: [linea({ total: 0 })] }, "2026-12-29")).toContain("cero");
  });

  it("desde 2027: tasa vigente, DNI bien escrito y nombre completo", () => {
    const no = (o: object, hoy = "2027-01-01", c: object = {}) => impedimento(2, { ...oficial, total: 100, cliente: { ...cliente, tax_id: null, ...c }, ...o }, hoy);
    expect([no({}), no({ tax_rate: 0 }), no({ tax_rate: 15 }), no({ tax_rate: 10.5 }, "2026-12-31")]).toEqual([null, null, null, null]);
    expect(no({ tax_rate: 10.5 })).toContain("15 %");
    expect(no({ tax_rate: 15 }, "2026-12-31")).toContain("10.5 %");
    expect(no({}, undefined, { tax_id: "4192037" })).toContain("8 dígitos");
    expect(no({}, undefined, { tax_id: "20600695770" })).toContain("8 dígitos");
    expect([no({}, undefined, { tax_id: "41920371" }), no({}, undefined, { tax_id: "001234567" }), no({ cliente: null })]).toEqual([null, null, null]);
    expect(no({}, undefined, { name: "Jo" })).toContain("nombre");
  });
});

it("interpreta la respuesta sin dar por aceptado lo que no lo está", () => {
  expect(estadoDe({ aceptada_por_sunat: true, sunat_responsecode: "0" })).toBe("accepted");
  expect(estadoDe({ aceptada_por_sunat: false, sunat_responsecode: null })).toBe("sent");
  expect(estadoDe({ aceptada_por_sunat: false, sunat_responsecode: "2017" })).toBe("rejected");
  expect(estadoDe({ aceptada_por_sunat: false, sunat_responsecode: "0109" })).toBe("sent");
  expect(estadoDe({ aceptada_por_sunat: true, anulado: true })).toBe("voided");
  const qr = "20600695771 | 01 | F001 | 000007 | 108.00 | 708.00 | 04-11-2026 | 6 | 20600695771 | hash";
  expect([esElMismo({ cadena_para_codigo_qr: qr }, 708), esElMismo({ cadena_para_codigo_qr: qr }, 700), esElMismo({}, 708)]).toEqual([true, false, null]);
});

it("una baja rechazada por SUNAT deja vigente el comprobante", () => {
  expect(estadoBaja({ aceptada_por_sunat: true })).toBe("voided");
  expect(estadoBaja({ aceptada_por_sunat: false, sunat_description: null })).toBe("voiding");
  expect(estadoBaja({ aceptada_por_sunat: false, sunat_responsecode: "2105" })).toBe("accepted");
  expect(estadoBaja({ aceptada_por_sunat: false, sunat_note: "comprobante 20600695771-01-F001-1 no existe" })).toBe("accepted");
  expect(estadoBaja({ aceptada_por_sunat: false, sunat_soap_error: "Servicio no disponible" })).toBe("voiding");
  expect(estadoBaja({ aceptada_por_sunat: false, sunat_description: "Comprobante a dar de baja no se encuentra registrado en SUNAT | comprobante 20600695771-01-F001-1 no existe" })).toBe("accepted");
});

it("el servidor solo llama a Nubefact", async () => {
  const { rutaValida } = await import("@/modulos/facturacion/nubefact");
  expect(rutaValida("https://api.nubefact.com/api/v1/48239908-7ae7-071765d4")).toBe(true);
  expect(rutaValida("https://miempresa.pse.pe/api/v1/48239908-7ae7")).toBe(true);
  for (const r of ["http://api.nubefact.com/api/v1/48239908", "https://169.254.169.254/api/v1/48239908", "https://api.nubefact.com.malo.test/api/v1/48239908", "https://malo.test/.pse.pe/api/v1/48239908",
    "https://x@api.nubefact.com/api/v1/48239908", "https://api.nubefact.com/otra", "https://localhost/api/v1/48239908", "nada"]) expect(rutaValida(r), r).toBe(false);
});
