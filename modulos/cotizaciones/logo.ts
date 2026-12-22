import "server-only";
import { PDFDocument } from "pdf-lib";

export const LOGO_ANCHO = 600;
export const LOGO_ALTO = 240;
const FIRMA = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * El navegador ya convierte el logo a un PNG pequeño, pero aquí no se confía en
 * eso: se comprueban firma, dimensiones y que de verdad se pueda dibujar. Medir
 * antes de descomprimir evita que una imagen gigante agote la memoria.
 */
export async function logoValido(base64: string) {
  if (base64.length > 600_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  const b = Buffer.from(base64, "base64");
  if (b.length < 33 || !FIRMA.every((x, i) => b[i] === x) || b.toString("latin1", 12, 16) !== "IHDR") return false;
  const [ancho, alto] = [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (!ancho || !alto || ancho > LOGO_ANCHO || alto > LOGO_ALTO) return false;
  try {
    await (await PDFDocument.create()).embedPng(b);
    return true;
  } catch {
    return false;
  }
}
