import Link from "next/link";
import { Portada, Preguntas } from "@/componentes/sitio/bloques";
import { JsonLd, Migas, metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { SITE_EMAIL, SITE_URL } from "@/lib/site";

const DESCRIPCION = "Desarrollo de software a medida para empresas del Perú: sistemas web, integraciones y procesos que hoy viven en Excel. Alcance y precio cerrados antes de empezar.";
const CONTACTO = "/contacto?app=implementacion";

export const metadata = metadatos({ titulo: "Desarrollo de software a medida en Perú", descripcion: DESCRIPCION, ruta: "/software-a-medida" });

const PROBLEMAS = [
  { t: "Un proceso que solo entiende una hoja de Excel", d: "La fórmula la hizo alguien que ya no está y nadie se atreve a tocarla.", r: "La convertimos en un sistema web con usuarios, permisos e historial de cambios." },
  { t: "Los mismos datos, escritos dos veces", d: "El pedido se anota en un sistema y se vuelve a copiar en otro.", r: "Conectamos los dos, si ambos permiten intercambiar datos. Eso se comprueba antes de cotizar." },
  { t: "Una forma de trabajar que ningún programa contempla", d: "Aprobaciones, órdenes de trabajo o cálculos propios de tu rubro.", r: "Construimos esa parte y dejamos lo común a herramientas que ya existen." },
  { t: "Clientes o vendedores que preguntan todo por mensaje", d: "Estado del pedido, saldo o precios, uno por uno.", r: "Creamos un acceso web donde cada uno consulta solo lo suyo." },
  { t: "Reportes que toman un día entero", d: "Se juntan archivos de varias áreas y el resultado llega tarde.", r: "Un reporte que lee los datos donde ya están y se actualiza sin rearmarlo." },
  { t: "A DeveloClick le falta algo para tu negocio", d: "Las aplicaciones te sirven, pero necesitas un paso más.", r: "Si también ayuda a otros negocios, puede entrar al producto. Si es solo tuyo, se cotiza aparte." },
];

const PASOS = [
  { t: "Nos cuentas el problema", d: "Cómo lo haces hoy, quién participa y qué te cuesta. Un archivo o una foto del cuaderno ayudan más que un documento largo." },
  { t: "Vemos si hace falta construir", d: "Si una aplicación que ya existe lo resuelve, nuestra o de otra empresa, te lo decimos. Suele salir más barato." },
  { t: "Recibes una propuesta cerrada", d: "Qué incluye, qué no, en cuántas etapas, cuánto cuesta y qué pasa después de la entrega. Todo por escrito." },
  { t: "Ves avances funcionando", d: "Primero la parte que más duele. La pruebas con tus datos y corriges el rumbo antes de seguir." },
  { t: "Entrega y puesta en marcha", d: "Cargamos lo necesario, lo usa tu equipo y resolvemos lo que aparezca según lo acordado." },
];

const COMPARAR = [
  ["Empiezas a usarlo", "El mismo día", "Al terminar la primera etapa"],
  ["Cómo se paga", "Una mensualidad", "Por proyecto, según el alcance"],
  ["Se adapta a ti", "En lo que ya trae configurable", "En todo lo que se acuerde"],
  ["Mejoras", "Llegan solas, para todos", "Las decides y las pagas tú"],
  ["Te conviene si", "Vendes, cotizas y cobras como la mayoría de comercios", "Lo que te diferencia no cabe en un programa común"],
];

const FAQ = [
  { p: "¿Cuánto cuesta un software a medida?", r: "Depende de cuántas pantallas y usuarios tiene, con qué sistemas se conecta y qué datos hay que migrar. Por eso no publicamos un precio: revisamos tu caso y te damos uno cerrado, por escrito, antes de empezar." },
  { p: "¿Cuánto demora?", r: "También depende del alcance. Lo dividimos en etapas para que uses la primera cuanto antes, y cada etapa lleva su fecha en la propuesta." },
  { p: "¿De quién es el código?", r: "Se define por escrito en la propuesta, junto con quién lo aloja y quién le da mantenimiento. Pídelo siempre, a nosotros o a cualquier otro proveedor." },
  { p: "¿Se puede conectar con el sistema que ya uso?", r: "Si ese sistema permite intercambiar datos, por una API o por archivos, normalmente sí. Lo comprobamos antes de cotizar para no prometer algo que no se puede." },
  { p: "¿Atienden fuera de tu ciudad?", r: "Sí. Trabajamos a distancia con empresas de todo el Perú, por correo y videollamada." },
  { p: "¿Y si solo tengo una idea?", r: "Sirve, si detrás hay un problema concreto. Cuéntanos quién lo tiene y cómo lo resuelve hoy." },
];

export default function SoftwareAMedida() {
  return (
    <>
      <JsonLd datos={{ "@context": "https://schema.org", "@type": "Service", name: "Desarrollo de software a medida", serviceType: "Desarrollo de software a medida", description: DESCRIPCION, url: `${SITE_URL}/software-a-medida`, areaServed: { "@type": "Country", name: "Perú" }, provider: { "@id": `${SITE_URL}/#organization` } }} />
      <Portada migas={<Migas ruta={[{ nombre: "Software a medida", href: "/software-a-medida" }]} />} titulo="Software a medida para lo que ningún programa resuelve." entrada="Desarrollamos sistemas web e integraciones para empresas del Perú. Empezamos por el problema, no por la tecnología, y el precio se cierra antes de empezar.">
        <div className="mt-8 flex flex-wrap gap-3">
          <BotonEnlace href={CONTACTO} className="min-h-12 px-7">Contar mi caso</BotonEnlace>
          <BotonEnlace href="/apps" variante="contorno" className="min-h-12 px-7">Ver aplicaciones listas</BotonEnlace>
        </div>
      </Portada>
      <section className="contenedor seccion">
        <h2 className="titulo-2 max-w-[22ch]">Qué problemas resolvemos</h2>
        <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {PROBLEMAS.map((x) => <div key={x.t} className="border-t-2 border-navy pt-5"><h3 className="titulo-3">{x.t}</h3><p className="mt-2 max-w-[52ch] text-gris">{x.d}</p><p className="mt-3 max-w-[52ch]">{x.r}</p></div>)}
        </div>
      </section>
      <section className="border-y border-borde bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2 max-w-[24ch]">¿Software a medida o una aplicación lista?</h2>
          <p className="entrada mt-4 max-w-[58ch]">Para inventario, ventas y cobranzas, casi siempre conviene empezar con una lista. A medida tiene sentido cuando tu proceso es de verdad distinto.</p>
          <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="Aplicación lista o software a medida">
            <table className="w-full min-w-[38rem] text-left text-[0.9375rem]">
              <thead><tr className="border-b border-borde-fuerte"><td /><th scope="col" className="py-3 pr-6 font-semibold">Aplicación lista</th><th scope="col" className="py-3 font-semibold">Software a medida</th></tr></thead>
              <tbody>{COMPARAR.map(([a, b, c]) => <tr key={a} className="border-b border-borde align-top"><th scope="row" className="py-4 pr-6 font-normal text-gris">{a}</th><td className="py-4 pr-6">{b}</td><td className="py-4">{c}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="mt-6"><Link href="/precios" className="text-rojo underline underline-offset-4">Ver los precios de las aplicaciones listas</Link></p>
        </div>
      </section>
      <section className="contenedor seccion grid gap-12 lg:grid-cols-[1fr_1.35fr]">
        <div>
          <h2 className="titulo-2">Cómo trabajamos</h2>
          <p className="entrada mt-5 max-w-[42ch]">Sin contratos abiertos por horas: sabes qué recibes y cuánto cuesta cada etapa.</p>
          <h3 className="titulo-3 mt-10">Una muestra que puedes usar</h3>
          <p className="mt-2 max-w-[46ch] text-gris">DeveloClick es un sistema hecho por nosotros: inventario, ventas, cobranzas y pagos en línea. En vez de creernos, <Link href="/demo" className="text-rojo underline underline-offset-4">míralo pantalla por pantalla</Link>.</p>
        </div>
        <ol>{PASOS.map((p, i) => <li key={p.t} className="grid grid-cols-[2.5rem_1fr] border-t border-borde-fuerte py-6"><span aria-hidden className="text-lg font-semibold text-rojo">{i + 1}</span><div><h3 className="titulo-3">{p.t}</h3><p className="mt-1.5 text-gris">{p.d}</p></div></li>)}</ol>
      </section>
      <section className="border-t border-borde bg-fondo seccion"><div className="contenedor grid gap-10 lg:grid-cols-[1fr_1.8fr]"><h2 className="titulo-2">Preguntas sobre software a medida</h2><Preguntas items={FAQ} /></div></section>
      <section className="oscuro border-b border-white/15">
        <div className="contenedor py-20 md:py-28">
          <h2 className="titulo-1 max-w-[18ch]">¿Qué te hace perder más tiempo cada semana?</h2>
          <p className="entrada mt-5 max-w-[52ch]">Escríbelo en dos líneas. Te diremos si conviene construir algo o si ya existe.</p>
          <BotonEnlace href={CONTACTO} className="mt-8 min-h-12 px-7">Contar mi caso</BotonEnlace>
          <p className="mt-6 text-sm text-gris">¿Prefieres escribir? <a href={`mailto:${SITE_EMAIL}`} className="text-white underline underline-offset-4">{SITE_EMAIL}</a></p>
        </div>
      </section>
    </>
  );
}
