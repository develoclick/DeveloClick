"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dentroDelLimite } from "./limite";
import { rutaSegura } from "./rutas";
import { COOKIE_EMPRESA } from "./sesion";
import { PLATAFORMA_ACTIVA, SITE_URL } from "./site";
import { clienteServidor } from "./supabase/servidor";
import { correo, fallo, valoresDe, type Estado } from "./validacion/comun";

const clave = z.string({ error: "Escribe una contraseña" }).min(10, "Usa al menos 10 caracteres").max(72, "Máximo 72 caracteres");
const NO_ACTIVA: Estado = { ok: false, mensaje: "La plataforma todavía no está abierta en este sitio." };
const DEMASIADOS: Estado = { ok: false, mensaje: "Demasiados intentos. Espera unos minutos y vuelve a probar." };
const urlConfirmar = (siguiente: string) => `${SITE_URL}/auth/confirmar?siguiente=${encodeURIComponent(siguiente)}`;

export async function entrar(_: Estado, datos: FormData): Promise<Estado> {
  if (!PLATAFORMA_ACTIVA) return NO_ACTIVA;
  const r = z.object({ correo, clave: z.string().min(1, "Escribe tu contraseña").max(200) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  if (!(await dentroDelLimite("entrar", 10, 10))) return { ...DEMASIADOS, valores: valoresDe(datos) };
  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: r.data.correo, password: r.data.clave });
  if (error) {
    return {
      ok: false, valores: valoresDe(datos),
      mensaje: error.code === "email_not_confirmed" ? "Falta confirmar tu correo. Abre el enlace que te enviamos." : "El correo o la contraseña no coinciden.",
    };
  }
  redirect(rutaSegura(datos.get("siguiente")));
}

export async function registrarse(_: Estado, datos: FormData): Promise<Estado> {
  if (!PLATAFORMA_ACTIVA) return NO_ACTIVA;
  const r = z.object({ correo, clave }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  if (!(await dentroDelLimite("registro", 5, 60))) return { ...DEMASIADOS, valores: valoresDe(datos) };
  const siguiente = rutaSegura(datos.get("siguiente"), "/empezar");
  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.signUp({ email: r.data.correo, password: r.data.clave, options: { emailRedirectTo: urlConfirmar(siguiente) } });
  if (error) {
    return { ok: false, valores: valoresDe(datos), mensaje: error.code === "weak_password" ? "Esa contraseña es fácil de adivinar. Prueba con otra más larga." : "No pudimos crear la cuenta. Si ya tienes una, entra con tu correo." };
  }
  if (data.session) redirect(siguiente);
  return { ok: true, mensaje: `Te enviamos un enlace a ${r.data.correo}. Ábrelo para confirmar tu cuenta.` };
}

export async function pedirClave(_: Estado, datos: FormData): Promise<Estado> {
  if (!PLATAFORMA_ACTIVA) return NO_ACTIVA;
  const r = z.object({ correo }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  if (!(await dentroDelLimite("recuperar", 5, 60))) return { ...DEMASIADOS, valores: valoresDe(datos) };
  const supabase = await clienteServidor();
  await supabase.auth.resetPasswordForEmail(r.data.correo, { redirectTo: urlConfirmar("/nueva-clave") });
  // Misma respuesta exista o no la cuenta.
  return { ok: true, mensaje: "Si hay una cuenta con ese correo, recibirás un enlace para cambiar la contraseña." };
}

export async function cambiarClave(_: Estado, datos: FormData): Promise<Estado> {
  if (!PLATAFORMA_ACTIVA) return NO_ACTIVA;
  const r = z.object({ clave }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error);
  const supabase = await clienteServidor();
  const { error } = await supabase.auth.updateUser({ password: r.data.clave });
  if (error) return { ok: false, mensaje: "No pudimos cambiarla. Pide un enlace nuevo e inténtalo otra vez." };
  redirect("/dashboard");
}

export async function salir() {
  const supabase = await clienteServidor();
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(COOKIE_EMPRESA);
  redirect("/login");
}
