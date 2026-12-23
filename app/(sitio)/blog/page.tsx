import type { Metadata } from "next";
import Link from "next/link";
import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { getAllPosts } from "@/lib/blog";
import { fechaLarga } from "@/lib/formato";

const base = metadatos({ titulo: "Blog", descripcion: "Guías prácticas de inventario, costos y gestión para pequeñas y medianas empresas.", ruta: "/blog" });
export const metadata: Metadata = { ...base, alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } } };

export default function Blog() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Blog", href: "/blog" }]} />} titulo="Guías para ordenar tu negocio." entrada="Procedimientos que puedes aplicar hoy, uses o no nuestras aplicaciones." />
      <section className="contenedor py-12 md:py-16">
        <div className="border-b border-borde">
          {getAllPosts().map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="group grid gap-x-10 gap-y-2 border-t border-borde py-7 hover:border-navy md:grid-cols-[13rem_1fr]">
              <p className="text-sm text-gris">{p.category}<br /><time dateTime={p.date}>{fechaLarga(p.date)}</time></p>
              <div><h2 className="titulo-3 group-hover:text-rojo">{p.title}</h2><p className="mt-1.5 max-w-[65ch] text-gris">{p.excerpt}</p></div>
            </Link>
          ))}
        </div>
      </section>
      <CierreCta titulo="De la guía a la práctica." texto="Inventario lleva el kardex, los mínimos y los márgenes por ti." app="inventario" />
    </>
  );
}
