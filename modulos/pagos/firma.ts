import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Firma de los avisos de Mercado Pago. Igual que el validador de su SDK oficial
 * (mercadopago/sdk-nodejs, src/utils/webhook): HMAC-SHA256 en hexadecimal de
 * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`, omitiendo lo que no llegó.
 */
export function firmaValida(o: { firma: string | null; peticion: string | null; id: string | null; secreto: string }) {
  if (!o.firma || !o.secreto) return false;
  const partes = new Map(o.firma.split(",").map((p) => { const i = p.indexOf("="); return [p.slice(0, i).trim().toLowerCase(), p.slice(i + 1).trim()] as const; }));
  const ts = partes.get("ts"), v1 = partes.get("v1");
  if (!ts || !/^\d+$/.test(ts) || !v1) return false;
  const texto = `${o.id ? `id:${o.id};` : ""}${o.peticion ? `request-id:${o.peticion};` : ""}ts:${ts};`;
  const esperada = Buffer.from(createHmac("sha256", o.secreto).update(texto).digest("hex"));
  const recibida = Buffer.from(v1);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}
