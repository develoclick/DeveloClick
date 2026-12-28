import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { igv } from "@/lib/calculos";
import { appPorSlug } from "@/lib/catalogo";
import { PLANTILLAS } from "@/lib/plantillas";
import { leerProductos } from "@/modulos/inventario/importar";

describe("igv", () => {
  it("agrega y separa el impuesto, y las partes siempre suman el total", () => {
    expect(igv(100, 18, false)).toEqual({ valor: 100, impuesto: 18, total: 118 });
    expect(igv(118, 18, true)).toEqual({ valor: 100, impuesto: 18, total: 118 });
    expect(igv(632.6, 18, false)).toEqual({ valor: 632.6, impuesto: 113.87, total: 746.47 });
    expect(igv(50, 10.5, true)).toEqual({ valor: 45.25, impuesto: 4.75, total: 50 });
    expect(igv(80, 0, true)).toEqual({ valor: 80, impuesto: 0, total: 80 });
  });
});

describe("plantillas", () => {
  it.each(PLANTILLAS)("$slug: archivo, aplicación y tabla completos", (p) => {
    expect(existsSync(`public/plantillas/${p.archivo}`)).toBe(true);
    expect(appPorSlug(p.app)).toBeTruthy();
    for (const f of p.ejemplo.filas) expect(f).toHaveLength(p.ejemplo.cabeceras.length);
    expect(p.descripcionSeo.length).toBeLessThanOrEqual(160);
  });

  it("la lista de ferretería se puede pegar en Productos", () => {
    const { cabeceras, filas } = PLANTILLAS.find((p) => p.slug === "lista-de-productos-de-ferreteria-excel")!.ejemplo;
    const celda = (x: string) => (x.includes('"') ? `"${x.replaceAll('"', '""')}"` : x);
    const r = leerProductos([cabeceras, ...filas].map((f) => f.map(celda).join("\t")).join("\n"));
    expect(r.columnas).toEqual(["name", "sku", "category", "unit"]);
    expect(r.filas.map((f) => f.error)).toEqual(filas.map(() => undefined));
    expect(r.filas[0].producto.name).toBe('Tubo PVC 1/2" x 5 m');
  });
});
