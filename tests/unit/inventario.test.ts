import { describe, expect, it } from "vitest";
import { aCsv } from "@/modulos/inventario/exportar";
import { leerProductos } from "@/modulos/inventario/importar";

describe("leerProductos", () => {
  it("lee lo copiado de Excel con títulos en cualquier orden", () => {
    const { filas, conTitulos } = leerProductos("Código\tDescripción\tP. Venta\tStock Actual\nCEM-01\tCemento 42.5 kg\t32.50\t1,200\n");
    expect(conTitulos).toBe(true);
    expect(filas).toHaveLength(1);
    expect(filas[0].producto).toMatchObject({ sku: "CEM-01", name: "Cemento 42.5 kg", stock: 1200 });
  });
  it("sin títulos usa el orden indicado", () => {
    const { filas } = leerProductos("Clavo 3\"\tCL3\tFijación\tkg\t4.5\t7\t20\t5");
    expect(filas[0]).toMatchObject({ linea: 1, producto: { name: 'Clavo 3"', sku: "CL3", unit: "kg", cost: 4.5, price: 7, stock: 20, min_stock: 5 } });
  });
  it("CSV con punto y coma y celda entre comillas", () => {
    const { filas } = leerProductos('nombre;precio\n"Tubo; 1/2 ""agua""";12,5');
    expect(filas[0].producto).toMatchObject({ name: 'Tubo; 1/2 "agua"', price: 12.5 });
  });
  it("marca errores con la línea real y no inventa valores", () => {
    const { filas } = leerProductos("nombre,sku,stock\nA,1,diez\n\nB,1,-2\n,3,1");
    expect(filas.map((f) => [f.linea, f.error])).toEqual([[2, "El stock no es un número: «diez»"], [4, "El stock es negativo"], [5, "Falta el nombre"]]);
  });
  it("detecta SKU repetidos sin distinguir mayúsculas", () => {
    expect(leerProductos("nombre,sku\nA,x1\nB,X1").filas[1].error).toBe("SKU repetido en la fila 2");
  });
  it("texto vacío", () => expect(leerProductos("  \n\n").filas).toEqual([]));
});

describe("aCsv", () => {
  it("escapa y neutraliza fórmulas, sin tocar números negativos", () => {
    expect(aCsv(["a", "b"], [["=1+1", -3], ['x,"y"', null], ["@cmd", 2.5]])).toBe('\ufeffa,b\r\n\'=1+1,-3\r\n"x,""y""",\r\n\'@cmd,2.5');
  });
  it("lo exportado se puede volver a importar", () => {
    const csv = aCsv(["Nombre", "SKU", "Costo", "Precio", "Stock", "Mínimo"], [["Cable, 2.5 mm", "C-1", 1.25, 2, 1500.5, 10]]);
    expect(leerProductos(csv).filas[0].producto).toMatchObject({ name: "Cable, 2.5 mm", cost: 1.25, stock: 1500.5, min_stock: 10 });
  });
});
