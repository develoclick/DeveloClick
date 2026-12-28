/** Valor acumulado de lo devuelto de una venta, con la misma cuenta que register_return. */
export function valorDevuelto(lineas: { vendida: number; devuelta: number; total: number; devueltoTotal: number; ahora: number }[], v: { tasa: number; incluido: boolean; moneda: string; totalVenta: number }) {
  const dec = v.moneda === "CLP" ? 0 : 2, redondear = (n: number) => Number(`${Math.round(Number(`${Number(n.toFixed(8))}e${dec}`))}e-${dec}`);
  let suma = 0, todo = 0;
  for (const l of lineas) {
    const q = Math.min(l.vendida, l.devuelta + l.ahora);
    suma += l.ahora === 0 ? l.devueltoTotal : q === l.vendida ? l.total : redondear((l.total * q) / l.vendida);
    todo += l.total;
  }
  suma = redondear(suma);
  if (suma === redondear(todo)) return v.totalVenta;
  return v.incluido ? suma : redondear(suma + redondear((suma * v.tasa) / 100));
}
