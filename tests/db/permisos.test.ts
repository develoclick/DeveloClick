import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite;
let owner: string, admin: string, empleado: string, lector: string, org: string, prod: string;

beforeAll(async () => {
  db = await crearBase();
  [owner, admin, empleado, lector] = await Promise.all(
    ["owner", "admin", "empleado", "lector"].map((n) => crearUsuario(db, `${n}@a.test`)),
  );
  org = await crearEmpresa(db, owner, "Ferretería");
  await sumarMiembro(db, org, admin, "admin");
  await sumarMiembro(db, org, empleado, "employee");
  await sumarMiembro(db, org, lector, "viewer");
  prod = await crearProducto(db, owner, org, { name: "Clavo", stock: 10 });
});

describe("roles", () => {
  it("solo lectura: ve, pero no escribe", async () => {
    expect((await como(db, lector, "select 1 from public.products")).length).toBe(1);
    await expect(como(db, lector, "select public.record_movement($1, $2, 'in', 1)", [org, prod])).rejects.toThrow("sin_permiso");
    await expect(como(db, lector, "insert into public.categories (org_id, name) values ($1, 'x')", [org])).rejects.toThrow(/row-level/);
    expect(await como(db, lector, "update public.products set price = 1 returning id")).toEqual([]);
  });

  it("empleado: opera inventario, pero no gestiona la empresa", async () => {
    await como(db, empleado, "select public.record_movement($1, $2, 'in', 1)", [org, prod]);
    expect(await como(db, empleado, "update public.organizations set name = 'Otra' returning id")).toEqual([]);
    expect(await como(db, empleado, "select 1 from public.audit_log")).toEqual([]);
    await expect(como(db, empleado, "select public.create_invitation($1, 'x@a.test', 'viewer')", [org])).rejects.toThrow("sin_permiso");
  });

  it("administrador: no puede tocar propietarios, crear administradores ni ascenderse", async () => {
    await expect(como(db, admin, "select public.update_member($1, $2, 'viewer')", [org, owner])).rejects.toThrow("sin_permiso");
    await expect(como(db, admin, "select public.update_member($1, $2, 'owner')", [org, admin])).rejects.toThrow("sin_permiso");
    await expect(como(db, admin, "select public.update_member($1, $2, 'admin')", [org, empleado])).rejects.toThrow("sin_permiso");
    await expect(como(db, admin, "select public.create_invitation($1, 'x@a.test', 'admin')", [org])).rejects.toThrow("sin_permiso");
  });

  it("la empresa nunca se queda sin propietario", async () => {
    await expect(como(db, owner, "select public.update_member($1, $2, 'viewer')", [org, owner])).rejects.toThrow("ultimo_propietario");
    await expect(como(db, owner, "select public.update_member($1, $2, null)", [org, owner])).rejects.toThrow("ultimo_propietario");
  });
});

describe("invitaciones", () => {
  it("solo sirve para el correo invitado, verificado y una vez; el hash no es legible", async () => {
    const [{ t }] = await como(db, owner, "select public.create_invitation($1, 'Nuevo@A.test', 'employee') t", [org]);
    const intruso = await crearUsuario(db, "intruso@x.test");
    await expect(como(db, intruso, "select public.accept_invitation($1)", [t])).rejects.toThrow("correo_distinto");
    const nuevo = await crearUsuario(db, "nuevo@a.test", false);
    await expect(como(db, nuevo, "select public.accept_invitation($1)", [t])).rejects.toThrow("correo_distinto");
    await db.query("update auth.users set email_confirmed_at = now() where id = $1", [nuevo]);
    await como(db, nuevo, "select public.accept_invitation($1)", [t]);
    await expect(como(db, nuevo, "select public.accept_invitation($1)", [t])).rejects.toThrow("invitacion_invalida");
    await expect(como(db, owner, "select token_hash from public.invitations")).rejects.toThrow(/permission denied/);
  });

  it("respeta el límite de usuarios del plan", async () => {
    // Business admite 5 y ya hay 5 personas.
    await expect(como(db, owner, "select public.create_invitation($1, 'sexto@a.test', 'viewer')", [org])).rejects.toThrow("limite_usuarios");
  });

  it("una invitación vencida no se acepta", async () => {
    const otro = await crearUsuario(db, "dueno2@a.test");
    const o2 = await crearEmpresa(db, otro, "Otra empresa");
    const [{ t }] = await como(db, otro, "select public.create_invitation($1, 'tarde@a.test', 'viewer') t", [o2]);
    await db.query("update public.invitations set expires_at = now() - interval '1 minute' where org_id = $1", [o2]);
    const tarde = await crearUsuario(db, "tarde@a.test");
    await expect(como(db, tarde, "select public.accept_invitation($1)", [t])).rejects.toThrow("invitacion_invalida");
  });
});

describe("suscripciones", () => {
  it("la prueba es única por usuario y hay un tope de empresas", async () => {
    const u = await crearUsuario(db, "multi@a.test");
    const o1 = await crearEmpresa(db, u, "Uno SAC");
    const o2 = await crearEmpresa(db, u, "Dos SAC");
    const apps = async (o: string) =>
      ((await como(db, u, "select public.org_access($1) a", [o]))[0].a as { apps: string[] }).apps;
    expect(await apps(o1)).toEqual(["cotizaciones", "cuentas-por-cobrar", "inventario", "links-de-pago", "ventas"]); // las apps no publicadas no aparecen
    expect(await apps(o2)).toEqual([]);
    await crearEmpresa(db, u, "Tres SAC");
    await expect(crearEmpresa(db, u, "Cuatro SAC")).rejects.toThrow("limite_organizaciones");
  });

  it("al vencer se bloquea en el servidor; al renovar vuelve con los datos intactos", async () => {
    const u = await crearUsuario(db, "vence@a.test");
    const o = await crearEmpresa(db, u, "Vence SAC");
    const p = await crearProducto(db, u, o, { name: "Tornillo", stock: 3 });
    await db.query("update public.subscriptions set current_period_end = now() - interval '1 day' where org_id = $1", [o]);
    expect(await como(db, u, "select 1 from public.products")).toEqual([]);
    await expect(como(db, u, "select public.record_movement($1, $2, 'in', 1)", [o, p])).rejects.toThrow("app_no_contratada");
    await expect(como(db, u, `select public.create_products($1, '[{"name":"x"}]')`, [o])).rejects.toThrow("app_no_contratada");

    const staff = await crearUsuario(db, "staff@develoclick.test");
    await db.query("insert into public.platform_admins (user_id) values ($1)", [staff]);
    await como(db, staff, "select public.admin_set_subscription($1, 'inventario', 'active', now() + interval '30 days')", [o]);
    expect((await como(db, u, "select stock from public.products"))[0].stock).toBe("3.000");
    // El equipo interno administra cuentas, pero no ve el inventario del cliente.
    expect(await como(db, staff, "select 1 from public.products")).toEqual([]);
  });

  it("cancelar conserva el acceso hasta el fin del periodo pagado", async () => {
    const u = await crearUsuario(db, "cancela@a.test");
    const o = await crearEmpresa(db, u, "Cancela SAC");
    await db.query("update public.subscriptions set status = 'canceled' where org_id = $1", [o]);
    const [{ a }] = await como(db, u, "select public.org_access($1) a", [o]);
    expect((a as { apps: string[] }).apps).toContain("inventario");
  });
});

describe("leads", () => {
  it("solo los ve el equipo de DeveloClick", async () => {
    await db.query("insert into public.leads (name, email) values ('Lead', 'l@x.test')");
    expect(await como(db, owner, "select 1 from public.leads")).toEqual([]);
    const staff = await crearUsuario(db, "staff2@develoclick.test");
    await db.query("insert into public.platform_admins (user_id) values ($1)", [staff]);
    expect((await como(db, staff, "select 1 from public.leads")).length).toBe(1);
  });
});
