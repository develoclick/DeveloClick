import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { PLATAFORMA_ACTIVA } from "./site";
import { clienteServidor } from "./supabase/servidor";

export type Rol = "owner" | "admin" | "employee" | "viewer";
export const ROLES: Record<Rol, string> = { owner: "Propietario", admin: "Administrador", employee: "Empleado", viewer: "Solo lectura" };
export type Empresa = { id: string; name: string; tax_id: string | null; country: string; currency: string; phone: string | null; address: string | null; employee_sees_costs: boolean; employee_max_discount: number | null; closed_at: string | null };

export const COOKIE_EMPRESA = "dc_empresa";

export const exigirUsuario = cache(async () => {
  if (!PLATAFORMA_ACTIVA) redirect("/login");
  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, usuario: data.user };
});

/**
 * Empresa activa y lo que esta persona puede hacer en ella.
 * La cookie solo indica preferencia: se valida contra las membresías reales.
 */
export const exigirEmpresa = cache(async () => {
  const { supabase, usuario } = await exigirUsuario();
  const { data: propias, error } = await supabase.from("memberships").select("org_id").eq("user_id", usuario.id).order("created_at");
  if (error) throw new Error("No se pudieron leer las empresas");
  if (!propias.length) redirect("/empezar");
  const preferida = (await cookies()).get(COOKIE_EMPRESA)?.value;
  const id = (propias.find((m) => m.org_id === preferida) ?? propias[0]).org_id as string;

  const leerAcceso = (org: string) => supabase.rpc("org_access", { p_org: org });
  const [empresas, primero] = await Promise.all([
    supabase.from("organizations").select("id, name, tax_id, country, currency, phone, address, employee_sees_costs, employee_max_discount, closed_at").in("id", propias.map((m) => m.org_id)).order("name"),
    leerAcceso(id),
  ]);
  if (empresas.error) throw new Error("No se pudo leer la empresa");
  const todas = empresas.data as Empresa[], abiertas = todas.filter((e) => !e.closed_at);
  // Una cuenta cerrada no se usa: se pasa a otra empresa de la persona o a la página que lo explica.
  if (!abiertas.length) redirect("/cuenta-cerrada");
  const empresa = abiertas.find((e) => e.id === id) ?? abiertas[0];
  const acceso = empresa.id === id ? primero : await leerAcceso(empresa.id);
  if (acceso.error) throw new Error("No se pudo leer la empresa");
  const a = acceso.data as { role: Rol; apps: string[]; max_users: number; max_products: number };
  const puedeGestionar = a.role === "owner" || a.role === "admin";
  return {
    supabase, usuario, empresa,
    empresas: abiertas,
    cerradas: todas.length - abiertas.length,
    rol: a.role, apps: a.apps, maxUsuarios: a.max_users, maxProductos: a.max_products,
    puedeEscribir: a.role !== "viewer",
    puedeGestionar,
    // La base aplica lo mismo: esto solo decide qué se muestra.
    veCostos: puedeGestionar || empresa.employee_sees_costs,
    /** Descuento máximo de esta persona, en %. Nulo si no tiene tope. */
    tope: a.role === "employee" ? empresa.employee_max_discount : null,
  };
});

/** Aplicaciones que comparten la lista de clientes. */
export const CON_CLIENTES = ["cotizaciones", "ventas", "cuentas-por-cobrar"];

/** Como exigirEmpresa, pero además debe estar contratada alguna de estas aplicaciones. */
export async function exigirApp(...apps: string[]) {
  const c = await exigirEmpresa();
  if (!apps.some((a) => c.apps.includes(a))) redirect("/dashboard/suscripcion");
  return c;
}

/** Equipo de DeveloClick. Para el resto la ruta no existe. */
export const exigirInterno = cache(async () => {
  const c = await exigirUsuario();
  const { data } = await c.supabase.rpc("am_i_platform_admin");
  if (data !== true) notFound();
  return c;
});
