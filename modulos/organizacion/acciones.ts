"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { enviarCorreo } from "@/lib/correo";
import { mensajeDe } from "@/lib/errores";
import { fechaLarga } from "@/lib/formato";
import { COOKIE_EMPRESA, exigirEmpresa, exigirUsuario } from "@/lib/sesion";
import { SITE_URL } from "@/lib/site";
import { correo, fallo, leerNumero, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { cancelarCobros } from "@/modulos/pagos/cancelar";
import { CORREO_EQUIPO } from "@/modulos/pagos/manual";
import { PAISES } from "./paises";

const nombre = texto(2, 120, "Escribe el nombre de tu empresa");

async function recordarEmpresa(id: string) {
  (await cookies()).set(COOKIE_EMPRESA, id, { httpOnly: true, sameSite: "lax", secure: SITE_URL.startsWith("https"), path: "/", maxAge: 31_536_000 });
}

export async function crearEmpresa(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, usuario } = await exigirUsuario();
  const r = z.object({ nombre, pais: z.enum(PAISES.map((p) => p.codigo), { error: "Elige un país" }) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const pais = PAISES.find((p) => p.codigo === r.data.pais)!;
  const { data, error } = await supabase.rpc("create_organization", { p_name: r.data.nombre, p_country: pais.codigo, p_currency: pais.moneda });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  await enviarCorreo({ para: CORREO_EQUIPO, asunto: `Nueva empresa: ${r.data.nombre}`, texto: `${r.data.nombre} (${pais.codigo}) creó su cuenta con ${usuario.email}. Escríbele hoy para ayudarle a empezar.\n\n${SITE_URL}/admin` });
  await recordarEmpresa(data as string);
  redirect("/dashboard");
}

export async function editarEmpresa(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  const r = z.object({ nombre, ruc: opcional(20), telefono: opcional(30), direccion: opcional(200) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { data, error } = await supabase.from("organizations")
    .update({ name: r.data.nombre, tax_id: r.data.ruc ?? null, phone: r.data.telefono ?? null, address: r.data.direccion ?? null })
    .eq("id", empresa.id).select("id");
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  if (!data.length) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }), valores: valoresDe(datos) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, mensaje: "Datos guardados." };
}

export async function guardarPermisos(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  const escrito = String(datos.get("tope") ?? "").trim(), tope = escrito ? leerNumero(escrito, empresa.country) : null;
  if (escrito && (tope === null || tope === undefined || !(tope >= 0 && tope <= 100))) return { ok: false, errores: { tope: "Escribe un número entre 0 y 100" }, valores: valoresDe(datos) };
  const { data, error } = await supabase.from("organizations").update({ employee_sees_costs: datos.get("costos") === "si", employee_max_discount: tope }).eq("id", empresa.id).select("id");
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  if (!data.length) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }), valores: valoresDe(datos) };
  revalidatePath("/dashboard", "layout");
  return { ok: true, mensaje: "Permisos guardados. Ya rigen para todo el equipo." };
}

export async function cambiarEmpresa(datos: FormData) {
  await exigirUsuario();
  // exigirEmpresa ignora la cookie si la persona no pertenece a esa empresa.
  await recordarEmpresa(z.uuid().parse(datos.get("empresa")));
  redirect("/dashboard");
}

export async function invitar(_: Estado, datos: FormData): Promise<Estado & { enlace?: string }> {
  const { supabase, empresa } = await exigirEmpresa();
  const r = z.object({ correo, rol: z.enum(["admin", "employee", "viewer"], { error: "Elige un rol" }) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { data, error } = await supabase.rpc("create_invitation", { p_org: empresa.id, p_email: r.data.correo, p_role: r.data.rol });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const enlace = `${SITE_URL}/invitacion/${data}`;
  const enviado = await enviarCorreo({
    para: r.data.correo, asunto: `${empresa.name} te invitó a DeveloClick`,
    texto: `Hola:\n\n${empresa.name} te dio acceso a su cuenta. Entra o crea tu cuenta con este mismo correo:\n\n${enlace}\n\nEl enlace vence en 7 días.`,
  });
  revalidatePath("/dashboard/usuarios");
  return { ok: true, enlace, mensaje: enviado ? `Invitación enviada a ${r.data.correo}.` : `Invitación creada. Envíale este enlace a ${r.data.correo}:` };
}

export async function anularInvitacion(datos: FormData) {
  const { supabase, empresa } = await exigirEmpresa();
  await supabase.from("invitations").delete().eq("org_id", empresa.id).eq("id", z.uuid().parse(datos.get("id")));
  revalidatePath("/dashboard/usuarios");
}

export async function aceptarInvitacion(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirUsuario();
  const { data, error } = await supabase.rpc("accept_invitation", { p_token: String(datos.get("token")) });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  await recordarEmpresa(data as string);
  redirect("/dashboard");
}

export async function cambiarMiembro(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  const r = z.object({ persona: z.uuid(), rol: z.enum(["owner", "admin", "employee", "viewer", "retirar"]) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return { ok: false, mensaje: "Elige un rol válido." };
  const { error } = await supabase.rpc("update_member", { p_org: empresa.id, p_user: r.data.persona, p_role: r.data.rol === "retirar" ? null : r.data.rol });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  revalidatePath("/dashboard/usuarios");
  return { ok: true, mensaje: r.data.rol === "retirar" ? "Acceso retirado." : "Rol actualizado." };
}

export async function cerrarCuenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa, rol, usuario } = await exigirEmpresa();
  const r = z.object({ nombre: texto(1, 120, "Escribe el nombre de la empresa"), motivo: opcional(500) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  // Se comprueba todo antes de tocar el cobro: un nombre mal escrito no debe cancelar la suscripción.
  if (rol !== "owner") return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }), valores: valoresDe(datos) };
  if (r.data.nombre.toLowerCase() !== empresa.name.trim().toLowerCase()) return { ok: false, errores: { nombre: mensajeDe({ message: "nombre_no_coincide" }) }, valores: valoresDe(datos) };
  try {
    await cancelarCobros(empresa.id);
  } catch (e) {
    console.error("No se canceló el cobro al cerrar la cuenta", e instanceof Error ? e.message : e);
    return { ok: false, mensaje: "No pudimos confirmar con Mercado Pago que tu cobro mensual quedó cancelado, así que no cerramos la cuenta. Vuelve a intentarlo en unos minutos o escríbenos.", valores: valoresDe(datos) };
  }
  const { data, error } = await supabase.rpc("close_organization", { p_org: empresa.id, p_name: r.data.nombre, p_reason: r.data.motivo ?? null });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const c = data as { emails: string[]; delete_after: string };
  await Promise.all([
    ...c.emails.map((para) => enviarCorreo({
      para, asunto: `Cerraste la cuenta de ${empresa.name}`,
      texto: `Hola:\n\n${usuario.email} cerró la cuenta de ${empresa.name} en DeveloClick. No habrá más cobros y nadie de tu equipo puede entrar.\n\nSi fue un error, reábrela aquí antes del ${fechaLarga(c.delete_after)}:\n\n${SITE_URL}/cuenta-cerrada\n\nDesde esa fecha borraremos los datos de forma definitiva y no se podrán recuperar.\n\nDeveloClick`,
    })),
    enviarCorreo({ para: CORREO_EQUIPO, asunto: `Cuenta cerrada: ${empresa.name}`, texto: `${usuario.email} cerró la cuenta de ${empresa.name}.\n\nMotivo: ${r.data.motivo ?? "no lo dijo"}\n\nPodrás borrar sus datos desde el ${fechaLarga(c.delete_after)}:\n${SITE_URL}/admin/clientes/${empresa.id}` }),
  ]);
  redirect("/cuenta-cerrada");
}

export async function reabrirCuenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, usuario } = await exigirUsuario();
  const id = z.uuid().safeParse(datos.get("empresa"));
  if (!id.success) return { ok: false, mensaje: mensajeDe({ message: "no_encontrado" }) };
  const { data, error } = await supabase.rpc("reopen_organization", { p_org: id.data });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  const c = data as { company: string };
  await enviarCorreo({ para: CORREO_EQUIPO, asunto: `Cuenta reabierta: ${c.company}`, texto: `${usuario.email} reabrió la cuenta de ${c.company}.\n\n${SITE_URL}/admin/clientes/${id.data}` });
  await recordarEmpresa(id.data);
  redirect("/dashboard");
}

export async function salirDeEmpresa(): Promise<Estado> {
  const { supabase, empresa } = await exigirEmpresa();
  const { error } = await supabase.rpc("leave_organization", { p_org: empresa.id });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  redirect("/dashboard");
}
