/** Fórmulas de las calculadoras públicas y del margen que muestra Inventario. */

/** Margen sobre el precio de venta, en %. Null si no se puede calcular. */
export const margen = (costo: number, precio: number) => (precio > 0 ? ((precio - costo) / precio) * 100 : null);

/** Precio necesario para lograr un margen sobre la venta. */
export const precioPorMargen = (costo: number, margenPct: number) =>
  costo >= 0 && margenPct >= 0 && margenPct < 100 ? costo / (1 - margenPct / 100) : null;

/** Recargo sobre el costo, en %. */
export const recargo = (costo: number, precio: number) => (costo > 0 ? ((precio - costo) / costo) * 100 : null);

/** Punto de reposición = consumo durante la entrega + reserva de seguridad. */
export const puntoReposicion = (ventaDiaria: number, diasEntrega: number, diasReserva: number) =>
  Math.ceil(ventaDiaria * diasEntrega + ventaDiaria * diasReserva);

const centavos = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Separa o agrega el impuesto. Se redondea una sola parte, para que valor + impuesto siempre dé el total. */
export function igv(monto: number, tasa: number, incluido: boolean) {
  const m = centavos(monto);
  const valor = incluido ? centavos(m / (1 + tasa / 100)) : m;
  const impuesto = incluido ? centavos(m - valor) : centavos((m * tasa) / 100);
  return { valor, impuesto, total: incluido ? m : centavos(m + impuesto) };
}
