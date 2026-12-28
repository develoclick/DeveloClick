import { describe, expect, it } from "vitest";
import { admiteAproximada, filtrosDeBusqueda, relevancia } from "@/lib/busqueda";

/** Aplica los filtros como lo haría la base: todos los grupos, cualquiera de sus opciones. */
function hallar(q: string, nombres: string[], aproximada = false) {
  const filtros = filtrosDeBusqueda(q, ["name"], { aproximada });
  return nombres.filter((n) => filtros.every((f) => new RegExp(/^name\.imatch\."([\s\S]*)"$/.exec(f)![1], "i").test(n)));
}
const LISTA = ['Tubo PVC 1/2"', 'Tubo PVC 3/4"', "Pintura látex blanca", "Cable THW 14 AWG", "Cemento Sol 42.5 kg", "Conector recto", "Clavo 3 pulgadas", "Broca 16 mm", "Caño galvanizado"];

describe("búsqueda", () => {
  it.each([
    ["tubo 1/2", ['Tubo PVC 1/2"']], ["pvc tubo", ['Tubo PVC 1/2"', 'Tubo PVC 3/4"']], ["TUBOS", ['Tubo PVC 1/2"', 'Tubo PVC 3/4"']], ['tubo 1/2"', ['Tubo PVC 1/2"']],
    ["latex", ["Pintura látex blanca"]], ["LÁTEX blanca", ["Pintura látex blanca"]], ["cable 14", ["Cable THW 14 AWG"]], ["conectores", ["Conector recto"]], ["clavos", ["Clavo 3 pulgadas"]],
    ["16mm", ["Broca 16 mm"]], ["cano", ["Caño galvanizado"]], ["42.5", ["Cemento Sol 42.5 kg"]], ["4215", []], ["cemeto", []],
  ])("«%s»", (q, esperado) => expect(hallar(q, LISTA)).toEqual(esperado));

  it("tolera un error por palabra larga, y no en códigos ni palabras cortas", () => {
    for (const q of ["cemeto", "cementto", "cemebto", "zemento", "semento sol"]) expect(hallar(q, LISTA, true), q).toEqual(["Cemento Sol 42.5 kg"]);
    expect(hallar("martillo", LISTA, true)).toEqual([]);
    expect([admiteAproximada("cemeto"), admiteAproximada("7751234567890"), admiteAproximada("tubo 1/2")]).toEqual([true, false, false]);
  });
  it("lo escrito no puede romper el filtro ni la expresión", () => {
    for (const q of ['a"),org_id.eq.x', "((", "[a", "a{2", "\\", "a|b", "$^", ".*", "a+b?", "%_"]) for (const f of filtrosDeBusqueda(q, ["name"], { exactas: ["barcode"], aproximada: true })) {
      expect(f).toMatch(/^name\.imatch\."[^"\\]*",barcode\.eq\."[^"\\]*"$/);
      expect(() => new RegExp(/imatch\."([^"]*)"/.exec(f)![1])).not.toThrow();
    }
    expect(filtrosDeBusqueda("  ", ["name"])).toEqual([]);
  });
  it("ordena primero el código exacto y luego lo que empieza igual", () => {
    const r = (nombre: string, sku: string | null = null) => relevancia("tubo", { nombre, codigos: [sku] });
    expect([r("Codo", "TUBO"), r("Tubo PVC"), r("Codo para tubo"), r("Microtubo")]).toEqual([0, 1, 2, 3]);
  });
});
