import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

/** JSON-LD. Se escapa `<` para que ningún texto pueda cerrar la etiqueta. */
export function JsonLd({ datos }: { datos: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />;
}

export type Miga = { nombre: string; href: string };

export function Migas({ ruta }: { ruta: Miga[] }) {
  const todas = [{ nombre: "Inicio", href: "/" }, ...ruta];
  return (
    <>
      <JsonLd datos={{
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: todas.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.nombre, item: `${SITE_URL}${m.href === "/" ? "" : m.href}` })),
      }} />
      <nav aria-label="Ruta de navegación">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-gris">
          {todas.map((m, i) => (
            <li key={m.href} className="flex items-center gap-1.5">
              {i > 0 && <ChevronRight aria-hidden className="size-3.5" />}
              {i === todas.length - 1 ? <span aria-current="page">{m.nombre}</span> : <Link href={m.href} className="underline-offset-4 hover:underline">{m.nombre}</Link>}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

export function metadatos({ titulo, descripcion, ruta, imagen }: { titulo: string; descripcion: string; ruta: string; imagen?: string }): Metadata {
  const imagenes = [{ url: imagen ?? "/og.png", width: 1200, height: 630, alt: titulo }];
  return {
    // Con títulos largos, la marca al final solo haría que Google los corte.
    title: titulo.length > 48 ? { absolute: titulo } : titulo,
    description: descripcion,
    alternates: { canonical: ruta },
    openGraph: { type: "website", locale: "es_PE", siteName: "DeveloClick", url: ruta, title: titulo, description: descripcion, images: imagenes },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: imagenes },
  };
}
