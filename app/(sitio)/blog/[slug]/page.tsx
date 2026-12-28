import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import Link from "next/link";
import { notFound } from "next/navigation";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { CierreCta } from "@/componentes/sitio/bloques";
import { JsonLd, Migas, metadatos } from "@/componentes/sitio/seo";
import { extractHeadings, getAllPosts, getPostBySlug, getRelatedPosts } from "@/lib/blog";
import { fechaLarga } from "@/lib/formato";
import { SITE_NAME, SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => getAllPosts().map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPostBySlug((await params).slug);
  if (!p) return {};
  const m = metadatos({ titulo: p.title, descripcion: p.description, ruta: `/blog/${p.slug}` });
  return { ...m, openGraph: { ...m.openGraph, type: "article", publishedTime: p.date, authors: [p.author] } };
}

export default async function Articulo({ params }: Props) {
  const p = getPostBySlug((await params).slug);
  if (!p) notFound();
  const indice = extractHeadings(p.content).filter((h) => h.depth === 2);
  return (
    <>
      <JsonLd datos={{
        "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.description, datePublished: p.date, image: `${SITE_URL}/og.png`,
        author: { "@type": p.author.startsWith("Equipo") ? "Organization" : "Person", name: p.author },
        publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL }, mainEntityOfPage: `${SITE_URL}/blog/${p.slug}`,
      }} />
      <div className="contenedor pt-8 pb-20">
        <Migas ruta={[{ nombre: "Blog", href: "/blog" }, { nombre: p.title, href: `/blog/${p.slug}` }]} />
        <header className="mt-10 max-w-[46rem]">
          <h1 className="titulo-1">{p.title}</h1>
          <p className="mt-6 text-gris">{p.author} · <time dateTime={p.date}>{fechaLarga(p.date)}</time> · {p.readingTime} min de lectura</p>
        </header>
        <div className="mt-12 grid gap-14 lg:grid-cols-[minmax(0,46rem)_1fr]">
          <article className="prosa min-w-0">
            <MDXRemote source={p.content} components={{ a: ({ href = "", ...x }) => <Link href={href} {...x} /> }} options={{ mdxOptions: { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSlug] } }} />
          </article>
          <aside className="order-first lg:order-none">
            <nav aria-label="Contenido del artículo" className="border-l-2 border-borde pl-5 lg:sticky lg:top-24">
              <p className="text-sm font-medium">En esta guía</p>
              <ul className="mt-2">{indice.map((h) => <li key={h.id}><a href={`#${h.id}`} className="block py-1.5 text-sm text-gris hover:text-navy">{h.text}</a></li>)}</ul>
            </nav>
          </aside>
        </div>
        <section className="mt-20 border-t border-borde pt-10">
          <h2 className="titulo-3">Sigue leyendo</h2>
          <ul className="mt-4 space-y-3">{getRelatedPosts(p).map((r) => <li key={r.slug}><Link href={`/blog/${r.slug}`} className="text-rojo underline underline-offset-4 hover:text-rojo-oscuro">{r.title}</Link></li>)}</ul>
        </section>
      </div>
      {p.category === "Cobranzas"
        ? <CierreCta titulo="Sabe a quién cobrar hoy." texto="Anota tus fiados y prueba Cuentas por cobrar durante 14 días. El mensaje de WhatsApp sale con el saldo exacto." app="cuentas-por-cobrar" />
        : <CierreCta titulo="Lleva tu stock sin Excel." texto="Pega tu lista de productos y prueba Inventario durante 14 días." app="inventario" />}
    </>
  );
}
