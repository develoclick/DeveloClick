import { Captura, CierreCta, Portada } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";

export const metadata = metadatos({
  titulo: "Demostración de Inventario",
  descripcion: "Recorre la aplicación de inventario pantalla por pantalla, con capturas reales y datos ficticios de una ferretería.",
  ruta: "/demo",
});

const PANTALLAS = [
  { t: "Pega tu lista desde Excel", d: "Copias las celdas y las pegas. Antes de guardar ves cuántos productos entrarán y qué filas hay que corregir.", a: "importar.png", an: 2000, al: 1300, alt: "Vista previa de la importación con una fila marcada en rojo por un precio inválido." },
  { t: "Mira qué tienes y qué falta", d: "La lista muestra existencias, mínimo, costo y precio. Los productos por reponer quedan marcados y se pueden filtrar.", a: "productos.png", an: 2400, al: 1440, alt: "Lista de productos con dos artículos marcados por reponer." },
  { t: "Revisa la historia de cada producto", d: "El kardex guarda cada entrada, salida y ajuste con el saldo que dejó, quién lo registró y por qué.", a: "kardex.png", an: 2000, al: 1300, alt: "Kardex de un producto con sus movimientos." },
];

export default function Demo() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Demostración", href: "/demo" }]} />} titulo="Inventario, pantalla por pantalla." entrada="Son capturas de la aplicación funcionando. La ferretería y sus productos son ficticios.">
        <div className="mt-8"><BotonEnlace href="/contacto?app=inventario">Pedir una demostración en vivo</BotonEnlace></div>
      </Portada>
      {PANTALLAS.map((p, i) => (
        <section key={p.a} className={i % 2 ? "seccion" : "border-y border-borde bg-fondo seccion"}>
          <div className="contenedor">
            <div className="grid gap-x-12 gap-y-3 md:grid-cols-2"><h2 className="titulo-2">{p.t}</h2><p className="entrada">{p.d}</p></div>
            <div className="mt-10"><Captura archivo={p.a} ancho={p.an} alto={p.al} alt={p.alt} prioridad={i === 0} /></div>
          </div>
        </section>
      ))}
      <CierreCta titulo="Ahora con tus productos." texto="Te damos acceso por 14 días y te ayudamos a cargar la primera lista." app="inventario" />
    </>
  );
}
