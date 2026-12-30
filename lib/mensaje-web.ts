import { APPS, SECTORES } from "./catalogo";

export const MENSAJE_GENERAL = "Hola, vi DeveloClick y quiero saber si sirve para mi negocio.";

/** Primer mensaje de WhatsApp según la página. Se arma en el servidor: el catálogo no viaja al navegador. */
export const MENSAJES_WEB: Record<string, string> = {
  "/precios": "Hola, vi los precios de DeveloClick y quiero saber qué plan me conviene.",
  "/software-a-medida": "Hola, quiero consultar por un software a medida para mi negocio.",
  "/demo": "Hola, quiero ver una demostración de DeveloClick para mi negocio.",
  ...Object.fromEntries(SECTORES.map((s) => [`/soluciones/${s.slug}`, `Hola, vi DeveloClick para ${s.nombre.toLowerCase()} y quiero saber si sirve para mi negocio.`])),
  ...Object.fromEntries(APPS.map((a) => [`/apps/${a.slug}`, `Hola, vi ${a.nombre} de DeveloClick y quiero saber si sirve para mi negocio.`])),
};
