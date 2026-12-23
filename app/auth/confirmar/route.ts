import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { rutaSegura } from "@/lib/rutas";
import { PLATAFORMA_ACTIVA, SITE_URL } from "@/lib/site";
import { clienteServidor } from "@/lib/supabase/servidor";

const TIPOS: EmailOtpType[] = ["signup", "recovery", "email", "email_change", "invite", "magiclink"];

/**
 * Llegada desde los enlaces del correo y desde Google (`via=google`, con `code`).
 * Acepta `token_hash` (plantillas de docs/architecture/authentication.md, sirve
 * en cualquier dispositivo) y `code` (plantilla por defecto, mismo navegador).
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const ir = (ruta: string) => NextResponse.redirect(`${SITE_URL}${ruta}`);
  if (!PLATAFORMA_ACTIVA) return ir("/login");
  const supabase = await clienteServidor();
  const code = q.get("code"), token = q.get("token_hash"), tipo = q.get("type") as EmailOtpType;
  let ok = false;
  if (token && TIPOS.includes(tipo)) ok = !(await supabase.auth.verifyOtp({ token_hash: token, type: tipo })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  // Cancelar en Google vuelve aquí sin `code`.
  if (!ok && q.get("via") === "google") return ir(`/login?aviso=google&siguiente=${encodeURIComponent(rutaSegura(q.get("siguiente")))}`);
  if (!ok) return ir("/login?aviso=enlace");
  return ir(tipo === "recovery" ? "/nueva-clave" : rutaSegura(q.get("siguiente"), "/empezar"));
}
