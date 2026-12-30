import { describe, expect, it } from "vitest";
import { margen, precioPorMargen, puntoReposicion, recargo } from "@/lib/calculos";
import { rutaSegura } from "@/lib/rutas";
import { fallo, leerNumero, valoresDe } from "@/lib/validacion/comun";
import { esquemaLead } from "@/lib/validacion/lead";

describe("leerNumero", () => {
  it.each([
    ["12", 12], ["12.5", 12.5], ["12,5", 12.5], ["1,234.50", 1234.5], ["1.234,50", 1234.5], ["1,500", 1500],
    ["1.500", 1.5], ["S/ 12.50", 12.5], ["US$ 3", 3], ["-4", -4], ["1,234,567", 1234567], ["12.", 12], ["1 250.00", 1250],
  ])("en Perú lee «%s» como %d", (t, n) => expect(leerNumero(t, "PE")).toBe(n));
  it.each([["1.500", 1500], ["1,5", 1.5], ["1.234.567,8", 1234567.8], ["12.5", 12.5]])("en España lee «%s» como %d", (t, n) => expect(leerNumero(t, "ES")).toBe(n));
  it.each(["", "abc", "12 und", "1,2,3", "1.2.3,4", "1,23.4", "--5", "1e5", null, undefined, NaN, Infinity])("rechaza %s", (t) => expect(leerNumero(t)).toBeNull());
});

describe("rutaSegura", () => {
  it.each(["https://malo.com", "//malo.com", "/\\malo.com", "\\\\malo.com", "javascript:alert(1)", "/a\\b", "/\t/malo.com", "/x\nSet-Cookie: a", "", null, undefined])("descarta %s", (r) => expect(rutaSegura(r)).toBe("/dashboard"));
  it("conserva rutas internas", () => expect(rutaSegura("/dashboard/inventario?q=1")).toBe("/dashboard/inventario?q=1"));
});

describe("cálculos", () => {
  it("margen y recargo no son lo mismo", () => { expect(margen(60, 100)).toBe(40); expect(recargo(60, 100)).toBeCloseTo(66.667, 2); });
  it("precio por margen", () => { expect(precioPorMargen(60, 40)).toBeCloseTo(100); expect(precioPorMargen(60, 100)).toBeNull(); });
  it("sin precio no hay margen", () => { expect(margen(10, 0)).toBeNull(); expect(recargo(0, 10)).toBeNull(); });
  it("punto de reposición redondea hacia arriba", () => expect(puntoReposicion(1.5, 5, 3)).toBe(12));
});

describe("formularios", () => {
  it("nunca devuelve contraseñas al navegador", () => {
    const d = new FormData();
    d.set("correo", "a@b.pe"); d.set("clave", "secreta"); d.set("$ACTION_ID", "x");
    expect(valoresDe(d)).toEqual({ correo: "a@b.pe" });
  });
  it("lead: exige nombre y correo, y limpia lo opcional", () => {
    const mal = esquemaLead.safeParse({ nombre: "", correo: "x" });
    expect(mal.success).toBe(false);
    if (!mal.success) expect(Object.keys(fallo(mal.error).errores!).sort()).toEqual(["correo", "nombre"]);
    expect(esquemaLead.parse({ nombre: " Ana ", correo: " ANA@X.PE ", telefono: "  " })).toMatchObject({ nombre: "Ana", correo: "ana@x.pe", telefono: undefined });
  });
  it("lead: rechaza enlaces en el nombre, y en el mensaje si no pasó por la página", () => {
    const l = (x: object) => esquemaLead.safeParse({ nombre: "Ana", correo: "ana@x.pe", ...x });
    const campos = (r: ReturnType<typeof l>) => (r.success ? [] : Object.keys(fallo(r.error).errores!));
    expect(campos(l({ nombre: "Hello http://x.com/abc Owner" }))).toEqual(["nombre"]);
    expect(campos(l({ mensaje: "Hi x.com/abc Admin" }))).toEqual(["mensaje"]);
    expect(campos(l({ mensaje: "Mi tienda es www.tienda.pe", entrada: "/contacto" }))).toEqual([]);
    expect(campos(l({ nombre: "J. Pérez", empresa: "Tienda.pe", mensaje: "Vendo y/o alquilo. Tengo 600 productos" }))).toEqual([]);
  });
});
