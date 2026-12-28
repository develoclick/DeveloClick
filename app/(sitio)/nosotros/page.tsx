import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";

export const metadata = metadatos({
  titulo: "Nosotros",
  descripcion: "DeveloClick crea aplicaciones empresariales sencillas para negocios que hoy trabajan con Excel. Así decidimos qué construir y qué no.",
  ruta: "/nosotros",
});

const PRINCIPIOS = [
  { t: "Una aplicación, un problema", d: "Si una función no ayuda a resolverlo, no entra. Es la forma más segura de que alguien la aprenda en un día." },
  { t: "Publicamos lo que funciona", d: "Las capturas son del producto real y lo que está en desarrollo aparece como tal." },
  { t: "Tus datos son tuyos", d: "Puedes exportarlos a Excel en cualquier momento. Quedarte tiene que ser una decisión, no una trampa." },
  { t: "Decimos cuándo no te conviene", d: "Si necesitas varios almacenes, contabilidad o guías de remisión desde el primer día, hay sistemas mejores para ti y te lo diremos." },
];

export default function Nosotros() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Nosotros", href: "/nosotros" }]} />} titulo="Hacemos software que se entiende sin manual." entrada="DeveloClick nació desarrollando software a medida. Hoy creamos aplicaciones para negocios que ya no caben en un Excel y a los que un ERP les queda grande, y seguimos construyendo a medida lo que ninguna aplicación resuelve." />
      <section className="bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2">Cómo trabajamos</h2>
          <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">{PRINCIPIOS.map((p) => <div key={p.t} className="border-t-2 border-navy pt-5"><h3 className="titulo-3">{p.t}</h3><p className="mt-2 max-w-[50ch] text-gris">{p.d}</p></div>)}</div>
        </div>
      </section>
      <CierreCta titulo="¿Llevas tu negocio en Excel?" texto="Queremos ver cómo lo haces. Media hora de conversación nos enseña más que cualquier estudio." />
    </>
  );
}
