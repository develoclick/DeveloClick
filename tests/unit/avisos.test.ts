import { beforeEach, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({ insertados: [] as unknown[], borrados: 0, duplicado: false, envia: true, correos: [] as { para: string; asunto: string; texto: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/correo", () => ({ CORREO_ACTIVO: true, enviarCorreo: async (m: { para: string; asunto: string; texto: string }) => { estado.correos.push(m); return estado.envia; } }));
vi.mock("@/lib/supabase/servicio", () => ({
  clienteServicio: () => ({
    rpc: async () => ({ data: [{ org_id: "o", company: "Ferretería", kind: "por_vencer", trial: true, period_end: "2027-01-05T15:00:00Z", emails: ["a@a.test"] }], error: null }),
    from: () => {
      const borrar = { eq: () => borrar, then: (f: (x: object) => void) => { estado.borrados++; f({}); } };
      return { insert: async (x: unknown) => { estado.insertados.push(x); return { error: estado.duplicado ? { code: "23505" } : null }; }, delete: () => borrar };
    },
  }),
}));
const { enviarAvisos } = await import("@/modulos/pagos/avisos");

beforeEach(() => Object.assign(estado, { insertados: [], borrados: 0, duplicado: false, envia: true, correos: [] }));

it("reserva, envía y no lo libera", async () => {
  expect(await enviarAvisos()).toEqual({ activo: true, enviados: 1, fallidos: 0 });
  expect(estado.correos[0].asunto).toBe("Tu prueba de DeveloClick termina el 5 de enero de 2027");
  expect(estado.correos[0].texto).toContain("/dashboard/suscripcion");
  expect(estado.borrados).toBe(0);
});
it("si otra ejecución ya lo reservó, no escribe dos veces", async () => {
  estado.duplicado = true;
  expect(await enviarAvisos()).toMatchObject({ enviados: 0 });
  expect(estado.correos).toEqual([]);
});
it("si el correo falla, lo libera para mañana", async () => {
  estado.envia = false;
  expect(await enviarAvisos()).toMatchObject({ enviados: 0, fallidos: 1 });
  expect(estado.borrados).toBe(1);
});
