import type { NextRequest } from "next/server";
import { descargar } from "@/lib/descarga";
import { fechaHora } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { AREAS, aRpc, describir, leerFiltro, type EventoInterno } from "@/modulos/interno/datos";

export async function GET(request: NextRequest) {
  const { supabase } = await exigirInterno();
  const q = Object.fromEntries(request.nextUrl.searchParams);
  const { data, error } = await supabase.rpc("admin_events", { ...aRpc(leerFiltro(q)), p_page: 1, p_size: 5000 });
  if (error) throw new Error("No se pudieron leer las operaciones");
  return descargar("operaciones", ["Fecha", "Empresa", "Módulo", "Operación", "Quién"],
    (data as EventoInterno[]).slice(0, 5000).map((x) => [fechaHora(x.at), x.company, AREAS[x.area], describir(x.action, x.entity), x.email ?? "Automático"]), q.formato ?? null);
}
