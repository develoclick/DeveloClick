import "server-only";
import { headers } from "next/headers";

/**
 * Límite de intentos por IP en memoria.
 * En Vercel cada instancia lleva su propia cuenta, así que frena el abuso
 * casual, no un ataque distribuido. Para eso está el firewall de Vercel; el
 * inicio de sesión además lo limita Supabase Auth.
 */
const intentos = new Map<string, number[]>();

export async function dentroDelLimite(accion: string, max: number, minutos: number) {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const clave = `${accion}:${ip}`;
  const desde = Date.now() - minutos * 60_000;
  const recientes = (intentos.get(clave) ?? []).filter((t) => t > desde);
  if (recientes.length >= max) return false;
  if (intentos.size > 5000) intentos.clear();
  intentos.set(clave, [...recientes, Date.now()]);
  return true;
}
