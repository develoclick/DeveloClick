import { describe, expect, it } from "vitest";
import { paisDelTelefono, telefonoCompleto } from "@/lib/telefono";

describe("teléfono con país", () => {
  it.each([
    ["987 654 321", "PE", "+51 987654321"], ["51987654321", "PE", "+51 987654321"], ["01 234 5678", "PE", "+51 12345678"],
    ["+57 300 123 4567", "PE", "+57 3001234567"], ["0051 987654321", "MX", "+51 987654321"], ["55 1234 5678", "MX", "+52 5512345678"],
    ["0991234567", "EC", "+593 991234567"], ["809-555-1234", "DO", "+1 8095551234"], ["+44 20 7946 0958", "otro", "+442079460958"],
  ])("%s en %s", (t, p, numero) => expect(telefonoCompleto(t, p)).toEqual({ numero }));
  it.each([["98765432", "PE"], ["831405897", "PE"], ["987654321", "CO"], ["12345", "MX"], ["2079460958", "otro"], ["+51 98", "PE"], ["no tengo", "PE"], ["987654321", undefined]])(
    "rechaza %s en %s", (t, p) => expect(telefonoCompleto(t, p)).toHaveProperty("error"));
  it("dice de qué país es", () => {
    expect(["+51 987654321", "+593 991234567", "+1 8095551234", "+1 3055551234", "+442079460958", "831405897", null].map(paisDelTelefono))
      .toEqual(["Perú", "Ecuador", "República Dominicana", "Estados Unidos o Canadá", null, null, null]);
  });
});
