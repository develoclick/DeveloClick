import { describe, expect, it } from "vitest";
import { mensajeDeuda, mensajeVenta } from "@/lib/mensajes";
import { enlaceWhatsapp, numeroWhatsapp } from "@/lib/whatsapp";

describe("número de WhatsApp", () => {
  it.each([
    ["987 654 321", "PE", "51987654321"], ["+51 987-654-321", "PE", "51987654321"], ["51987654321", "PE", "51987654321"], ["0051987654321", "PE", "51987654321"],
    ["0991234567", "EC", "593991234567"], ["55 1234 5678", "MX", "525512345678"], ["+34 612 345 678", "PE", "34612345678"],
    ["01 234 5678", "PE", null], ["", "PE", null], [null, "PE", null], ["987654321 / 912345678", "PE", null], ["no tiene", "PE", null],
  ])("%s en %s", (t, p, n) => expect(numeroWhatsapp(t, p)).toBe(n));
  it("sin número válido deja elegir el contacto", () => expect(enlaceWhatsapp("123", "PE", "Hola & adiós")).toBe("https://wa.me/?text=Hola%20%26%20adi%C3%B3s"));
});

describe("mensajes", () => {
  const venta = { code: "V-000001", customer_name: null, currency: "PEN", total: 20 };
  it("una venta larga se resume, y sin deuda no habla de saldo", () => {
    const m = mensajeVenta({ empresa: "Mi tienda", venta, debe: 0, lineas: Array.from({ length: 20 }, (_, i) => ({ description: `P${i}`, quantity: 1, unit: "unidad", total: 1 })) });
    expect(m).toMatch(/^Hola\. Gracias/);
    expect(m).toContain("y 5 más");
    expect(m).not.toContain("Queda por pagar");
  });
  it("la deuda dice si ya venció y suma por moneda", () => {
    const d = { concept: "Venta V-1", currency: "PEN", balance: 0.1, due_on: "2026-01-10" };
    expect(mensajeDeuda({ empresa: "X", cliente: "Ana", deudas: [d], hoy: "2026-01-11" })).toContain("que venció el 10 de enero de 2026");
    const m = mensajeDeuda({ empresa: "X", cliente: "Ana", hoy: "2026-01-10", deudas: [d, { ...d, balance: 0.2 }, { ...d, currency: "USD", balance: 5 }] });
    expect(m).toContain("vence el");
    expect(m).toMatch(/Total: S\/\s0\.30 \+ USD\s5\.00/);
  });
});
