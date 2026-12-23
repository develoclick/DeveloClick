import { NextResponse, type NextRequest } from "next/server";
import { googleActivo } from "@/lib/google";
import { dentroDelLimite } from "@/lib/limite";
import { rutaSegura } from "@/lib/rutas";
import { SITE_URL } from "@/lib/site";
import { clienteServidor } from "@/lib/supabase/servidor";

/** Salida hacia Google. Vuelve por /auth/confirmar, que abre la sesión. */
export async function GET(request: NextRequest) {
  const pedida = rutaSegura(request.nextUrl.searchParams.get("siguiente"));
  // Quien ya tiene empresa no debe crear otra: el panel lleva a /empezar solo a quien le falta.
  const siguiente = pedida === "/empezar" ? "/dashboard" : pedida;
  const fallo = () => NextResponse.redirect(`${SITE_URL}/login?aviso=google&siguiente=${encodeURIComponent(siguiente)}`);
  if (!(await googleActivo()) || !(await dentroDelLimite("google", 20, 10))) return fallo();
  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${SITE_URL}/auth/confirmar?siguiente=${encodeURIComponent(siguiente)}&via=google`,
      queryParams: { prompt: "select_account" },
      skipBrowserRedirect: true,
    },
  });
  return error || !data.url ? fallo() : NextResponse.redirect(data.url, 303);
}
