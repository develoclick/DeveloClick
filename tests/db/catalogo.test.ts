import { expect, it } from "vitest";
import { APPS, PLANES, PLANES_ASIGNABLES } from "@/lib/catalogo";
import { crearBase } from "./ayuda";

it("los planes y apps de la web coinciden con los que aplica la base de datos", async () => {
  const db = await crearBase();
  const p = await db.query("select id, price_usd::float usd, price_pen::float pen, max_users usuarios, max_products productos from public.plans where is_public order by sort_order");
  expect(p.rows).toEqual(PLANES.map(({ id, usd, pen, usuarios, productos }) => ({ id, usd, pen, usuarios, productos })));
  const retirados = ["cotizaciones", "cuentas-por-cobrar", "inventario", "ventas"];
  const todos = await db.query("select id, price_usd::float usd, price_pen::float pen from public.plans where id <> all($1) order by id", [retirados]);
  expect(todos.rows).toEqual(PLANES_ASIGNABLES.map(({ id, usd, pen }) => ({ id, usd, pen })).sort((a, b) => a.id.localeCompare(b.id)));
  const a = await db.query<{ slug: string }>("select slug from public.apps where is_available order by slug");
  expect(a.rows.map((x) => x.slug)).toEqual(APPS.filter((x) => x.estado !== "en-desarrollo").map((x) => x.slug).sort());
});
