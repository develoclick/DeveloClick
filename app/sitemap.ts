import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { APPS, SECTORES } from "@/lib/catalogo";
import { PLANTILLAS } from "@/lib/plantillas";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const rutas = [
    "", "/apps", ...APPS.map((a) => `/apps/${a.slug}`), "/soluciones", ...SECTORES.map((s) => `/soluciones/${s.slug}`),
    "/precios", "/software-a-medida", "/demo", "/recursos", ...PLANTILLAS.map((p) => `/recursos/${p.slug}`), "/recursos/calculadora-igv", "/recursos/margen-de-ganancia", "/recursos/punto-de-reposicion", "/nosotros", "/contacto", "/blog",
  ];
  // Sin lastModified en las páginas: una fecha que cambia en cada build no informa nada.
  return [
    ...rutas.map((r) => ({ url: `${SITE_URL}${r}` })),
    ...getAllPosts().map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.date })),
  ];
}
