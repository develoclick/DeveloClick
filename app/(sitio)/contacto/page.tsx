import { Anillos } from "@/componentes/sitio/anillos";
import { FormularioLead } from "@/componentes/sitio/formulario-lead";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { SITE_EMAIL, WHATSAPP } from "@/lib/site";

export const metadata = metadatos({
  titulo: "Solicitar acceso o demostración",
  descripcion: "Cuéntanos cómo trabajas hoy y te mostramos la aplicación con un ejemplo de tu negocio.",
  ruta: "/contacto",
});

export default function Contacto() {
  return (
    <section className="oscuro relative overflow-hidden border-b border-white/15">
    <Anillos className="-bottom-64 -left-64 size-[42rem]" />
    <div className="contenedor relative pt-8 pb-24">
      <Migas ruta={[{ nombre: "Contacto", href: "/contacto" }]} />
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="titulo-1">Cuéntanos cómo trabajas hoy.</h1>
          <p className="entrada mt-6 max-w-[45ch]">Leemos cada mensaje y respondemos por correo para coordinar una demostración o darte acceso.</p>
          <h2 className="titulo-3 mt-10">Qué pasa después</h2>
          <ol className="mt-4 space-y-3 text-gris">
            <li>1. Revisamos si la aplicación te sirve. Si no, te lo decimos.</li>
            <li>2. Te la mostramos con productos parecidos a los tuyos.</li>
            <li>3. Pruebas 14 días con tus datos, sin tarjeta.</li>
          </ol>
          <p className="mt-10">También puedes escribir a <a href={`mailto:${SITE_EMAIL}`} className="text-white underline underline-offset-4">{SITE_EMAIL}</a>{WHATSAPP && <> o por <a href={`https://wa.me/${WHATSAPP}`} className="text-white underline underline-offset-4">WhatsApp</a></>}.</p>
        </div>
        <div className="claro"><FormularioLead /></div>
      </div>
    </div>
    </section>
  );
}
