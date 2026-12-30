import { encode } from "uqr";

/** El mismo patrón que exige la base: el texto que llevan los QR de pago. */
export const esQr = (t: string) => /^[\x20-\x7E]{8,500}$/.test(t);

/** Dibujo del código como un solo trazo de cuadros de 1 × 1, con el margen blanco que necesita la cámara. */
export function trazoQr(texto: string) {
  const { data, size } = encode(texto, { ecc: "M", border: 4 });
  let d = "";
  data.forEach((fila, y) => {
    for (let x = 0; x < size; x++) {
      if (!fila[x]) continue;
      let n = 1;
      while (x + n < size && fila[x + n]) n++;
      d += `M${x} ${y}h${n}v1h-${n}z`;
      x += n - 1;
    }
  });
  return { d, lado: size };
}
