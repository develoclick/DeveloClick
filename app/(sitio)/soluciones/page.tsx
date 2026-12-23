import Link from "next/link";
import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { SECTORES } from "@/lib/catalogo";

export const metadata = metadatos({
  titulo: "Software para ferreterías y distribuidoras",
  descripcion: "Cómo usan DeveloClick los negocios que venden productos físicos: ferreterías, distribuidoras y mayoristas.",
  ruta: "/soluciones",
});

export default function Soluciones() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Para tu negocio", href: "/soluciones" }]} />} titulo="Para negocios que compran, guardan y venden productos." entrada="Empezamos por los sectores donde un error de stock cuesta una venta. Si tu negocio se parece, probablemente también te sirva." />
      <section className="contenedor py-12 md:py-16">
        <div className="border-b border-borde">
          {SECTORES.map((s) => (
            <Link key={s.slug} href={`/soluciones/${s.slug}`} className="group grid gap-x-10 gap-y-2 border-t border-borde py-8 hover:border-navy md:grid-cols-[18rem_1fr]">
              <h2 className="titulo-2 group-hover:text-rojo">{s.nombre}</h2>
              <p className="text-lg text-gris">{s.entrada}</p>
            </Link>
          ))}
        </div>
      </section>
      <CierreCta titulo="¿Tu negocio es distinto?" texto="Cuéntanos cómo trabajas. Si no te servimos, te lo diremos." />
    </>
  );
}
