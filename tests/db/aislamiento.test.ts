import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite;
let ana: string, beto: string, orgA: string, orgB: string, prodA: string, prodB: string, catB: string;

beforeAll(async () => {
  db = await crearBase();
  ana = await crearUsuario(db, "ana@a.test");
  beto = await crearUsuario(db, "beto@b.test");
  orgA = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  prodA = await crearProducto(db, ana, orgA, { name: "Martillo", sku: "M-1", stock: 10, cost: 5, price: 9 });
  prodB = await crearProducto(db, beto, orgB, { name: "Secreto B", sku: "M-1", stock: 7, category: "Privada" });
  catB = (await db.query<{ id: string }>("select id from public.categories where org_id = $1", [orgB])).rows[0].id;
});

describe("cobertura de RLS", () => {
  it("todas las tablas de public tienen RLS activo", async () => {
    const r = await db.query(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p') and not relrowsecurity`,
    );
    expect(r.rows).toEqual([]);
  });

  it("anon no tiene ningún privilegio sobre tablas ni funciones", async () => {
    const t = await db.query(
      `select c.relname, p.priv from pg_class c
       cross join (values ('select'),('insert'),('update'),('delete')) p(priv)
       where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
         and has_table_privilege('anon', c.oid, p.priv)`,
    );
    expect(t.rows).toEqual([]);
    const f = await db.query(
      `select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
         and has_function_privilege('anon', oid, 'execute')`,
    );
    expect(f.rows).toEqual([]);
  });

  it("authenticated no puede ejecutar funciones privadas que escriben", async () => {
    const f = await db.query<{ proname: string }>(
      `select proname from pg_proc where pronamespace = 'private'::regnamespace
         and has_function_privilege('authenticated', oid, 'execute') order by proname`,
    );
    expect(f.rows.map((x) => x.proname)).toEqual([
      "can_manage", "can_see_costs", "can_write", "has_app", "is_member", "is_platform_admin", "today_in",
    ]);
  });

  it("toda vista aplica el RLS de quien consulta, salvo las dos que ocultan costos y filtran por sí mismas", async () => {
    const v = await db.query(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'v'
         and not coalesce('security_invoker=true' = any(reloptions), false) order by relname`,
    );
    expect(v.rows).toEqual([{ relname: "movement_log" }, { relname: "product_list" }]);
  });

  it("toda función SECURITY DEFINER fija su search_path", async () => {
    const f = await db.query(
      `select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
         and prosecdef and not coalesce(array_to_string(proconfig, ',') like '%search_path=%', false)`,
    );
    expect(f.rows).toEqual([]);
  });
});

describe("lectura cruzada entre empresas", () => {
  const tablas = ["organizations", "memberships", "subscriptions", "audit_log", "categories", "products", "stock_movements", "movement_log", "product_list"];
  it.each(tablas)("%s: Ana solo ve filas de su empresa", async (tabla) => {
    const col = tabla === "organizations" ? "id" : "org_id";
    // Las vistas que filtran por sí mismas se comprueban con su dueño: el superusuario no pertenece a ninguna empresa.
    const total = await como(db, beto, `select 1 from public.${tabla} where ${col} = $1`, [orgB]);
    expect(total.length).toBeGreaterThan(0); // hay algo que filtrar
    expect(await como(db, ana, `select 1 from public.${tabla} where ${col} = $1`, [orgB])).toEqual([]);
  });

  it("un usuario sin empresa no ve nada", async () => {
    const nadie = await crearUsuario(db, "nadie@x.test");
    for (const t of tablas) expect(await como(db, nadie, `select 1 from public.${t}`)).toEqual([]);
  });

  it("el resumen y los accesos de otra empresa no se filtran", async () => {
    const r = await como(db, ana, "select * from public.inventory_summary($1)", [orgB]);
    expect(Number(r[0].products)).toBe(0);
    await expect(como(db, ana, "select public.org_access($1)", [orgB])).rejects.toThrow("sin_permiso");
  });
});

describe("escritura cruzada entre empresas", () => {
  it("no puede editar la empresa ni el producto ajeno", async () => {
    expect(await como(db, ana, "update public.organizations set name = 'X' where id = $1 returning id", [orgB])).toEqual([]);
    expect(await como(db, ana, "update public.products set price = 0 where id = $1 returning id", [prodB])).toEqual([]);
    expect(await como(db, ana, "delete from public.categories where id = $1 returning id", [catB])).toEqual([]);
  });

  it("no puede crear datos en otra empresa", async () => {
    await expect(como(db, ana, "insert into public.categories (org_id, name) values ($1, 'x')", [orgB])).rejects.toThrow(/row-level security/);
    await expect(como(db, ana, `select public.create_products($1, '[{"name":"x"}]')`, [orgB])).rejects.toThrow("sin_permiso");
  });

  it("no puede mover stock ajeno, ni pasando su propia empresa con el producto de otro", async () => {
    await expect(como(db, ana, "select public.record_movement($1, $2, 'out', 1)", [orgB, prodB])).rejects.toThrow("sin_permiso");
    await expect(como(db, ana, "select public.record_movement($1, $2, 'out', 1)", [orgA, prodB])).rejects.toThrow("no_encontrado");
  });

  it("no puede asignar a su producto una categoría ajena", async () => {
    await expect(como(db, ana, "update public.products set category_id = $1 where id = $2", [catB, prodA])).rejects.toThrow(/foreign key/);
  });

  it("no puede trasladar filas a otra empresa ni tocar el stock a mano", async () => {
    await expect(como(db, ana, "update public.products set org_id = $1 where id = $2", [orgB, prodA])).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "update public.products set stock = 999 where id = $1", [prodA])).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "delete from public.stock_movements")).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "update public.stock_movements set quantity = 1")).rejects.toThrow(/permission denied/);
  });

  it("no puede autoasignarse como miembro, administrador ni suscriptor", async () => {
    await expect(como(db, ana, "insert into public.memberships values ($1, $2, 'owner', 'a')", [orgB, ana])).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "insert into public.platform_admins (user_id) values ($1)", [ana])).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "update public.subscriptions set plan_id = 'pro'")).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "select public.admin_set_subscription($1, 'pro', 'active', now() + interval '1 year')", [orgA])).rejects.toThrow("sin_permiso");
    await expect(como(db, ana, "select public.create_invitation($1, 'ana2@a.test', 'employee')", [orgB])).rejects.toThrow("sin_permiso");
    await expect(como(db, ana, "select public.update_member($1, $2, null)", [orgB, beto])).rejects.toThrow("sin_permiso");
  });

  it("anon no lee ni escribe nada", async () => {
    await expect(como(db, null, "select * from public.products")).rejects.toThrow(/permission denied/);
    await expect(como(db, null, "insert into public.leads (name, email) values ('spam', 'a@b.c')")).rejects.toThrow(/permission denied/);
    await expect(como(db, null, "select public.create_organization('X y', 'PE', 'PEN')")).rejects.toThrow(/permission denied/);
  });

  it("dos empresas pueden usar el mismo SKU", async () => {
    const r = await db.query("select 1 from public.products where sku = 'M-1'");
    expect(r.rows.length).toBe(2);
  });
});

describe("quien pierde el acceso deja de ver los datos", () => {
  it("al retirar a una persona, su acceso termina en la siguiente consulta", async () => {
    const caro = await crearUsuario(db, "caro@a.test");
    await sumarMiembro(db, orgA, caro, "employee");
    expect((await como(db, caro, "select 1 from public.products")).length).toBe(1);
    await como(db, ana, "select public.update_member($1, $2, null)", [orgA, caro]);
    expect(await como(db, caro, "select 1 from public.products")).toEqual([]);
  });
});
