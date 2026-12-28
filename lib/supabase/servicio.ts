import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con la clave de servicio: SALTA el RLS.
 * Usos permitidos, siempre después de comprobar permisos o firma:
 *  - guardar leads del formulario público;
 *  - registrar cobros confirmados por Mercado Pago (modulos/pagos);
 *  - mostrar un link de pago a quien tiene su token y guardar su aviso (modulos/links);
 *  - leer credenciales cifradas y guardar resultados de Nubefact (modulos/facturacion).
 */
export function clienteServicio() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) return null;
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}
