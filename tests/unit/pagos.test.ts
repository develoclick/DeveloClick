import { createHmac, randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
import { firmaValida } from "@/modulos/pagos/firma";

vi.mock("server-only", () => ({}));

const secreto = "secreto-de-prueba";
const firmar = (texto: string, clave = secreto) => createHmac("sha256", clave).update(texto).digest("hex");

it("acepta solo la firma de Mercado Pago para ese recurso y esa petición", () => {
  const v1 = firmar("id:123;request-id:abc;ts:1704908010;");
  const buena = { firma: `ts=1704908010,v1=${v1}`, peticion: "abc", id: "123", secreto };
  expect(firmaValida(buena)).toBe(true);
  expect(firmaValida({ ...buena, firma: ` v1=${v1} , ts=1704908010` })).toBe(true);
  for (const mala of [{ id: "124" }, { peticion: "otra" }, { secreto: "otro" }, { secreto: "" }, { firma: null }, { firma: "" }, { firma: `v1=${v1}` }, { firma: `ts=1704908011,v1=${v1}` }, { firma: "ts=1704908010,v1=00" }, { firma: "ts=1704908010" }]) {
    expect(firmaValida({ ...buena, ...mala }), JSON.stringify(mala)).toBe(false);
  }
  expect(firmaValida({ ...buena, peticion: null, firma: `ts=1,v1=${firmar("id:123;ts:1;")}` })).toBe(true);
  // Con el secreto vacío, una firma hecha con secreto vacío tampoco pasa.
  expect(firmaValida({ ...buena, secreto: "", firma: `ts=1704908010,v1=${firmar("id:123;request-id:abc;ts:1704908010;", "")}` })).toBe(false);
});

it("lo cifrado solo se abre con la clave y para la misma empresa", async () => {
  vi.stubEnv("CLAVE_CIFRADO", randomBytes(32).toString("base64"));
  const { cifrar, descifrar } = await import("@/lib/cifrado");
  const c = cifrar("token-ñ", "empresa-a");
  expect(c).not.toContain("token");
  expect(cifrar("token-ñ", "empresa-a")).not.toBe(c);
  expect(descifrar(c, "empresa-a")).toBe("token-ñ");
  expect(() => descifrar(c, "empresa-b")).toThrow();
  const p = c.split("."); p[3] = Buffer.from("otro texto").toString("base64");
  expect(() => descifrar(p.join("."), "empresa-a")).toThrow();
  vi.stubEnv("CLAVE_CIFRADO", randomBytes(32).toString("base64"));
  expect(() => descifrar(c, "empresa-a")).toThrow();
  vi.stubEnv("CLAVE_CIFRADO", "corta");
  expect(() => cifrar("x", "y")).toThrow("CLAVE_CIFRADO");
});
