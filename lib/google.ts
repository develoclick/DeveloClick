import "server-only";
import { PLATAFORMA_ACTIVA } from "./site";

/**
 * ¿Está encendido el acceso con Google en Supabase?
 * Se pregunta a Supabase, así el botón aparece al activarlo allí, sin variables
 * nuevas ni otro despliegue, y nunca se muestra uno que no funciona.
 */
export async function googleActivo(): Promise<boolean> {
  if (!PLATAFORMA_ACTIVA) return false;
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });
    return r.ok && (await r.json())?.external?.google === true;
  } catch {
    return false;
  }
}
