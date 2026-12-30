import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, vera: string, beto: string, org: string, orgB: string, hoy: string, yape: string;
const servidor = (sql: string, p: unknown[] = []) => db.transaction(async (tx) => { await tx.exec("set local role service_role"); return (await tx.query<Record<string, unknown>>(sql, p)).rows; });
const cuenta = (u: string, o: string, d: object = {}) => como(db, u, "select public.add_collection_account($1, $2::jsonb) id", [o, JSON.stringify({ method: "wallet", label: "Yape", holder: "Ana de Prueba", number: "900 000 001", currency: "PEN", ...d })]).then((r) => r[0].id as string);
const crear = (u: string, o: string, d: object = {}, clave: string = crypto.randomUUID()) => como(db, u, "select public.create_payment_link($1, $2, $3::jsonb) id", [o, clave, JSON.stringify({ concept: "Pedido de cable", amount: 120.5, currency: "PEN", expires_on: hoy, ...d })]).then((r) => r[0].id as string);
const confirmar = (u: string, o: string, link: string, metodo = "wallet", ref: string | null = "OP1", dia = hoy) => como(db, u, "select public.confirm_payment_link($1, $2, $3::public.payment_method, $4, $5)", [o, link, metodo, ref, dia]);
const rechazar = (u: string, o: string, aviso: string, motivo = "No llegó") => como(db, u, "select public.reject_link_report($1, $2, $3)", [o, aviso, motivo]);
const cancelar = (u: string, o: string, link: string, motivo = "Ya no va") => como(db, u, "select public.cancel_payment_link($1, $2, $3)", [o, link, motivo]);
const token = async (link: string) => (await db.query<{ token: string }>("select token from public.payment_links where id = $1", [link])).rows[0].token;
const publico = async (t: string) => (await servidor("select public.public_payment_link($1) r", [t]))[0].r as (Record<string, unknown> & { state: string; accounts: Record<string, unknown>[] }) | null;
const avisar = async (link: string, ref = "123456", c = yape, quien = "Cliente Uno") => (await servidor("select public.report_link_payment($1, $2, $3, $4) r", [await token(link), c, quien, ref]))[0].r as Record<string, unknown>;
const estado = async (link: string) => (await como(db, ana, "select state from public.payment_link_list where id = $1", [link]))[0].state;
const deuda = (importe: number) => como(db, ana, "select public.create_receivable($1, gen_random_uuid(), $2::jsonb) id", [org, JSON.stringify({ customer: { name: `Bodega ${crypto.randomUUID().slice(0, 6)}` }, concept: "Fiado", currency: "PEN", amount: importe, issued_on: hoy, due_on: hoy })]).then((r) => r[0].id as string);
const pagado = async (d: string) => Number((await db.query<{ paid: string }>("select paid from public.receivables where id = $1", [d])).rows[0].paid);

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, vera, beto] = await Promise.all(["ana@a.test", "eva@a.test", "vera@a.test", "beto@b.test"].map((c) => crearUsuario(db, c)));
  org = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  await sumarMiembro(db, org, vera, "viewer");
  hoy = (await db.query<{ d: string }>("select private.org_today($1)::text d", [org])).rows[0].d;
  await expect(crear(ana, org)).rejects.toThrow("sin_cuenta_de_cobro");
  yape = await cuenta(ana, org);
});

it("solo dueño y administradores deciden a dónde va el dinero, y queda en el historial", async () => {
  await expect(cuenta(eva, org)).rejects.toThrow("sin_permiso");
  await expect(cuenta(beto, org)).rejects.toThrow("sin_permiso");
  await expect(como(db, eva, "select public.archive_collection_account($1, $2)", [org, yape])).rejects.toThrow("sin_permiso");
  await expect(cuenta(ana, org, { currency: "EUR" })).rejects.toThrow("moneda_invalida");
  await expect(cuenta(ana, org, { method: "cash" })).rejects.toThrow(/check/);
  await expect(cuenta(ana, org, { number: "<b>1</b>" })).rejects.toThrow(/check/);
  const otra = await cuenta(ana, org, { label: "Plin" });
  await como(db, ana, "select public.archive_collection_account($1, $2)", [org, otra]);
  expect(await como(db, ana, "select action from public.audit_log where entity = 'cuenta_de_cobro' and entity_id = $1 order by id", [otra])).toEqual([{ action: "crear" }, { action: "quitar" }]);
  // Escribir directo en la tabla no es posible ni para el dueño.
  for (const s of ["update public.collection_accounts set number = '999999'", "update public.payment_links set paid_at = now()", "delete from public.payment_link_reports"]) await expect(como(db, ana, s)).rejects.toThrow(/permission denied/);
});

it("el QR es de una billetera, lo decide quien gestiona y sale en la página de pago", async () => {
  const qr = "00020101021139QR-DE-PRUEBA", poner = (u: string, o: string, c: string, t: string | null) => como(db, u, "select public.set_collection_qr($1, $2, $3)", [o, c, t]);
  const c = await cuenta(ana, org, { label: "Plin QR" }), banco = await cuenta(ana, org, { method: "transfer", label: "Banco" });
  for (const u of [eva, vera, beto]) await expect(poner(u, org, c, qr)).rejects.toThrow("sin_permiso");
  await expect(poner(beto, orgB, c, qr)).rejects.toThrow("no_encontrado");
  await expect(como(db, null, "select public.set_collection_qr($1, $2, $3)", [org, c, qr])).rejects.toThrow(/permission denied/);
  await expect(poner(ana, org, banco, qr)).rejects.toThrow(/check/);
  for (const malo of ["corto", "x".repeat(501), "con\nsalto-de-linea", "ñandú-ñandú"]) await expect(poner(ana, org, c, malo)).rejects.toThrow(/check/);
  await poner(ana, org, c, qr);
  const l = await crear(eva, org), ver = async () => (await publico(await token(l)))!.accounts.find((a) => a.id === c)!.qr;
  expect(await ver()).toBe(qr);
  await poner(ana, org, c, null);
  expect(await ver()).toBeNull();
  expect((await como(db, ana, "select action from public.audit_log where entity_id = $1 order by id", [c])).map((x) => x.action)).toEqual(["crear", "agregar_qr", "quitar_qr"]);
  for (const x of [c, banco]) await como(db, ana, "select public.archive_collection_account($1, $2)", [org, x]);
  await poner(ana, org, c, qr).then(() => { throw new Error("no debió poder"); }, (e: Error) => expect(e.message).toContain("no_encontrado"));
  await cancelar(ana, org, l);
});

it("cada empresa ve solo lo suyo y quien solo lee no escribe", async () => {
  const l = await crear(eva, org);
  for (const t of ["collection_accounts", "payment_links", "payment_link_reports", "payment_link_list", "payment_link_report_list"]) {
    expect(await como(db, beto, `select 1 from public.${t}`)).toEqual([]);
    await expect(como(db, null, `select 1 from public.${t}`)).rejects.toThrow(/permission denied/);
  }
  await expect(crear(vera, org)).rejects.toThrow("sin_permiso");
  await expect(confirmar(vera, org, l)).rejects.toThrow("sin_permiso");
  await expect(confirmar(beto, org, l)).rejects.toThrow("sin_permiso");
  await expect(confirmar(beto, orgB, l)).rejects.toThrow("no_encontrado");
  await expect(cancelar(beto, orgB, l)).rejects.toThrow("no_encontrado");
  // La página pública solo la lee el servidor, que limita los intentos.
  for (const u of [null, ana]) {
    await expect(como(db, u, "select public.public_payment_link('x')")).rejects.toThrow(/permission denied/);
    await expect(como(db, u, "select public.report_link_payment('x', gen_random_uuid(), 'x', '1234')")).rejects.toThrow(/permission denied/);
  }
});

it("reintentar no duplica el link y los datos se validan", async () => {
  const clave = crypto.randomUUID();
  expect(await crear(ana, org, {}, clave)).toBe(await crear(ana, org, { amount: 9 }, clave));
  await expect(crear(ana, org, { amount: 0 })).rejects.toThrow("cantidad_invalida");
  await expect(crear(ana, org, { expires_on: "2020-01-01" })).rejects.toThrow("fecha_invalida");
  await expect(crear(ana, org, { expires_on: "2099-01-01" })).rejects.toThrow("fecha_invalida");
  await expect(crear(ana, org, { currency: "USD" })).rejects.toThrow("sin_cuenta_de_cobro");
  const ajeno = await como(db, beto, "insert into public.customers (org_id, name) values ($1, 'Ajeno') returning id", [orgB]);
  await expect(crear(ana, org, { customer_id: ajeno[0].id })).rejects.toThrow("cliente_invalido");
});

it("la página pública muestra lo justo y deja de mostrar cuentas cuando ya no se paga", async () => {
  const l = await crear(ana, org, { customer: { name: "Nombre Reservado", phone: "999" } });
  const p = (await publico(await token(l)))!;
  expect(p).toMatchObject({ company: "Empresa A", concept: "Pedido de cable", amount: 120.5, state: "pending", accounts: [{ label: "Yape", number: "900 000 001" }] });
  expect(JSON.stringify(p)).not.toMatch(/Reservado|ana@a|org_id/);
  expect(await publico("no-existe")).toBeNull();
  await db.query("update public.payment_links set expires_on = expires_on - 1 where id = $1", [l]);
  expect(await publico(await token(l))).toMatchObject({ state: "expired", accounts: [] });
  await expect(avisar(l)).rejects.toThrow("link_no_vigente");
  // La plata llegó igual: el negocio puede confirmar un link vencido.
  await confirmar(eva, org, l);
  expect(await publico(await token(l))).toMatchObject({ state: "paid", accounts: [] });
});

it("avisar no marca como pagado; el negocio confirma o rechaza", async () => {
  const l = await crear(eva, org);
  expect(await avisar(l, " ab 123 ")).toMatchObject({ email: "eva@a.test", reference: "AB123", company: "Empresa A" });
  expect(await estado(l)).toBe("reported");
  expect((await db.query("select paid_at from public.payment_links where id = $1", [l])).rows).toEqual([{ paid_at: null }]);
  await expect(avisar(l, "5555")).rejects.toThrow("aviso_en_revision");
  await expect(cancelar(ana, org, l)).rejects.toThrow("aviso_sin_revisar");
  const aviso = (await como(db, eva, "select id from public.payment_link_reports where link_id = $1", [l]))[0].id as string;
  await expect(rechazar(eva, org, aviso, "")).rejects.toThrow("falta_motivo");
  await expect(rechazar(beto, orgB, aviso)).rejects.toThrow("no_encontrado");
  await rechazar(eva, org, aviso);
  await expect(rechazar(eva, org, aviso)).rejects.toThrow("estado_invalido");
  expect(await publico(await token(l))).toMatchObject({ state: "pending", rejected: "No llegó" });
  await avisar(l, "7777");
  await expect(confirmar(eva, org, l, "cash")).rejects.toThrow("metodo_invalido");
  await expect(confirmar(eva, org, l, "wallet", "7777", "2099-01-01")).rejects.toThrow("fecha_invalida");
  await confirmar(eva, org, l, "wallet", "7777");
  await confirmar(eva, org, l, "transfer", "otro"); // repetir no cambia nada
  expect(await como(db, ana, "select state, paid_reference, paid_method::text, confirmed_by_email from public.payment_link_list where id = $1", [l])).toEqual([{ state: "paid", paid_reference: "7777", paid_method: "wallet", confirmed_by_email: "eva@a.test" }]);
  // La misma operación en otro link sale marcada.
  const otro = await crear(ana, org);
  await avisar(otro, "7777");
  expect(await como(db, ana, "select repeated from public.payment_link_report_list where link_id = $1", [otro])).toEqual([{ repeated: true }]);
  // Un link pagado por error lo anula el dueño, no un empleado.
  await expect(cancelar(eva, org, l)).rejects.toThrow("sin_permiso");
  await cancelar(ana, org, l);
  await expect(confirmar(ana, org, l)).rejects.toThrow("estado_invalido");
});

it("los avisos tienen tope y exigen una cuenta vigente de ese negocio", async () => {
  const l = await crear(ana, org);
  const ajena = await cuenta(beto, orgB);
  await expect(avisar(l, "1234", ajena)).rejects.toThrow("cuenta_no_vigente");
  await expect(avisar(l, "a;b--")).rejects.toThrow(/check/);
  for (let i = 0; i < 5; i++) {
    await avisar(l, `100${i}`);
    await rechazar(ana, org, (await db.query<{ id: string }>("select id from public.payment_link_reports where link_id = $1 and status = 'new'", [l])).rows[0].id);
  }
  await expect(avisar(l, "2000")).rejects.toThrow("limite_avisos");
});

it("confirmar el link de una deuda registra el abono una sola vez y nunca de más", async () => {
  const d = await deuda(100);
  await expect(crear(ana, org, { receivable_id: d, amount: 101 })).rejects.toThrow("link_excede_deuda");
  await expect(crear(beto, orgB, { receivable_id: d, amount: 10 })).rejects.toThrow("no_encontrado");
  const [a, b] = [await crear(ana, org, { receivable_id: d, amount: 60, currency: "USD" }), await crear(ana, org, { receivable_id: d, amount: 60 })];
  expect(await como(db, ana, "select currency, customer_id is not null c from public.payment_link_list where id = $1", [a])).toEqual([{ currency: "PEN", c: true }]);
  await confirmar(eva, org, a);
  await confirmar(eva, org, a);
  expect(await pagado(d)).toBe(60);
  // Al segundo ya no le alcanza el saldo: avisa y no registra nada.
  expect(await estado(b)).toBe("outdated");
  expect(await publico(await token(b))).toMatchObject({ state: "outdated", accounts: [] });
  await expect(confirmar(eva, org, b)).rejects.toThrow("link_excede_deuda");
  expect(await estado(b)).toBe("outdated");
  // Lo confirmado se deshace en el abono, y el link lo sigue.
  await expect(cancelar(ana, org, a)).rejects.toThrow("anula_abono_primero");
  const abono = (await db.query<{ id: string }>("select id from public.receivable_payments where receivable_id = $1", [d])).rows[0].id;
  await como(db, ana, "select public.void_receivable_payment($1, $2, 'Rebotó')", [org, abono]);
  expect(await pagado(d)).toBe(0);
  expect(await como(db, ana, "select state, cancel_reason from public.payment_link_list where id = $1", [a])).toEqual([{ state: "canceled", cancel_reason: "Abono anulado: Rebotó" }]);
  expect(await estado(b)).toBe("pending");
});

it("el resumen separa por moneda y sin plan vigente la página deja de funcionar", async () => {
  const usuario = await crearUsuario(db, "c@c.test"), o = await crearEmpresa(db, usuario, "Empresa C");
  const c = await cuenta(usuario, o);
  await cuenta(usuario, o, { method: "transfer", label: "BCP dólares", currency: "USD" });
  const [x, y] = [await crear(usuario, o, { amount: 10 }), await crear(usuario, o, { amount: 20 })];
  await crear(usuario, o, { amount: 5, currency: "USD" });
  await avisar(x, "4444", c);
  await confirmar(usuario, o, y);
  expect((await como(db, usuario, "select public.payment_links_summary($1) r", [o]))[0].r).toEqual({
    total: 3, reported: 1, accounts: 2, amounts: [{ currency: "PEN", pending: 0, reported: 10, paid_month: 20 }, { currency: "USD", pending: 5, reported: 0, paid_month: 0 }],
  });
  // El equipo corta una cuenta que engaña dando por vencida su prueba.
  const jefe = await crearUsuario(db, "jefe@d.test");
  await db.query("insert into public.platform_admins (user_id) values ($1)", [jefe]);
  await como(db, jefe, "select public.admin_set_subscription($1, 'business', 'expired', now())", [o]);
  expect(await publico(await token(x))).toBeNull();
  await expect(crear(usuario, o)).rejects.toThrow("app_no_contratada");
});
