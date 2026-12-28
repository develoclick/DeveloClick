/**
 * Precio de lista según la presentación, la cantidad y el cliente. La base hace
 * la misma cuenta (private.list_price); tests/db/ferreteria.test.ts comprueba que coinciden.
 */
export type Presentacion = { nombre: string; /** Cuántas unidades del producto contiene. */ factor: number; precio: number };
export type Tarifa = {
  /** Unidad en la que se lleva el stock. */
  base: string; precio: number; presentaciones: Presentacion[];
  /** Precio por mayor, por unidad base. `desde` nulo: solo para clientes con precio por mayor. */
  mayor: number | null; desde: number | null;
};

export const misma = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Cuántas unidades base son una de `unidad`. Nulo si el producto tiene presentaciones y esa no es ninguna. */
export function factorDe(t: Tarifa, unidad: string): number | null {
  if (!t.presentaciones.length || misma(unidad, t.base)) return 1;
  return t.presentaciones.find((p) => misma(p.nombre, unidad))?.factor ?? null;
}

const cuatro = (n: number) => Math.round(n * 10_000) / 10_000;

/** El menor entre el precio de esa presentación y el de por mayor, si rige. Cero: sin precio. */
export function precioDe(t: Tarifa, unidad: string, cantidad: number, mayorista: boolean) {
  const x = misma(unidad, t.base) ? undefined : t.presentaciones.find((p) => misma(p.nombre, unidad));
  const factor = x?.factor ?? 1, normal = x?.precio ?? t.precio;
  if (t.mayor === null || !(mayorista || (t.desde !== null && cantidad * factor >= t.desde))) return { precio: normal, porMayor: false };
  const mayor = cuatro(t.mayor * factor);
  return normal > 0 && normal <= mayor ? { precio: normal, porMayor: false } : { precio: mayor, porMayor: true };
}
