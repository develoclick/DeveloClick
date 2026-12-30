import { expect, it } from "vitest";
import { describir, enSegmento, haceCuanto, leerFiltro, ordenar, type EmpresaInterna } from "@/modulos/interno/datos";

const AHORA = Date.parse("2026-12-29T12:00:00Z"), hace = (d: number) => new Date(AHORA - d * 86_400_000).toISOString();
const e = (x: Partial<EmpresaInterna>): EmpresaInterna => ({ id: "1", name: "A", country: "PE", created_at: hace(30), owner: null, own: false, members: 1, roles: null, max_users: 5, products: 1, max_products: 100, stage: "activo", plan: "business", ends: hace(-20), provider: "manual", paid: 0, ops: 0, users: 0, areas: [], last_use: hace(1), ...x });

it("segmenta las empresas", () => {
  expect(enSegmento(e({}), "activo", AHORA)).toBe(true);
  expect(enSegmento(e({ ends: hace(-3) }), "porvencer", AHORA)).toBe(true);
  expect(enSegmento(e({ ends: hace(3), stage: "vencido" }), "porvencer", AHORA)).toBe(false);
  expect(enSegmento(e({ stage: "sin_plan", last_use: null }), "dormidas", AHORA)).toBe(false);
  expect(enSegmento(e({ last_use: null }), "dormidas", AHORA)).toBe(true);
  expect(enSegmento(e({ members: 4 }), "limite", AHORA)).toBe(true);
  expect(enSegmento(e({ members: 400, max_users: null }), "limite", AHORA)).toBe(false);
  expect(enSegmento(e({ stage: "cerrada" }), "cerradas", AHORA)).toBe(true);
  for (const otro of ["activo", "vencidas", "dormidas", "limite"] as const) expect(enSegmento(e({ stage: "cerrada", members: 9, last_use: null }), otro, AHORA)).toBe(false);
});
it("ordena sin fallar con empresas sin plan", () => {
  expect(ordenar([e({ name: "x", ends: null }), e({ name: "y", ends: null }), e({ name: "z" })], "vence").map((x) => x.name)).toEqual(["z", "x", "y"]);
});
it("describe operaciones y tiempos", () => {
  expect(describir("registrar", "venta")).toBe("Registró una venta");
  expect(describir("algo_nuevo", "cosa")).toBe("algo nuevo cosa");
  expect(haceCuanto(null)).toBe("Nunca");
  expect(haceCuanto(hace(3), AHORA)).toBe("hace 3 días");
});
it("ignora filtros inválidos", () => {
  expect(leerFiltro({ empresa: "x", area: "constructor", persona: ["a"], desde: "2026-02-31", hasta: "2026-12-01" })).toEqual({ empresa: "", area: "", persona: "", desde: "", hasta: "2026-12-01" });
});
