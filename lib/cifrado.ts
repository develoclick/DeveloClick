import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** 32 bytes en base64. Sin ella no se guardan credenciales de terceros. */
function clave() {
  const k = Buffer.from(process.env.CLAVE_CIFRADO ?? "", "base64");
  return k.length === 32 ? k : null;
}
export const CIFRADO_ACTIVO = clave() !== null;

/** `contexto` ata el texto a su dueño: copiado a otra empresa, no se descifra. */
export function cifrar(texto: string, contexto: string) {
  const k = clave();
  if (!k) throw new Error("Falta CLAVE_CIFRADO");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv).setAAD(Buffer.from(contexto));
  const datos = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), datos.toString("base64")].join(".");
}

export function descifrar(cifrado: string, contexto: string) {
  const k = clave();
  const [v, iv, sello, datos] = cifrado.split(".");
  if (!k || v !== "v1") throw new Error("No se pudo descifrar");
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"), { authTagLength: 16 }).setAAD(Buffer.from(contexto)).setAuthTag(Buffer.from(sello, "base64"));
  return Buffer.concat([d.update(Buffer.from(datos, "base64")), d.final()]).toString("utf8");
}
