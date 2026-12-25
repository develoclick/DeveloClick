import Link from "next/link";
import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { CalculadoraReposicion } from "@/componentes/sitio/calculadoras";
import { Migas, metadatos } from "@/componentes/sitio/seo";

export const metadata = metadatos({ titulo: "Calculadora de punto de reposición y stock mínimo", descripcion: "Calcula con cuántas unidades en stock debes volver a comprar, según tus ventas y lo que tarda el proveedor.", ruta: "/recursos/punto-de-reposicion" });

export default function Reposicion() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Recursos", href: "/recursos" }, { nombre: "Punto de reposición", href: "/recursos/punto-de-reposicion" }]} />} titulo="¿Cuándo toca volver a comprar?" entrada="Ni tan pronto que el dinero duerma en el almacén, ni tan tarde que pierdas la venta." />
      <div className="contenedor py-16">
        <CalculadoraReposicion />
        <div className="prosa mt-16 max-w-[68ch]">
          <h2>La fórmula</h2>
          <p><code>punto de reposición = venta diaria × (días de entrega + días de reserva)</code>. Si vendes 8 al día, el proveedor tarda 5 días y quieres 3 de reserva: 8 × 8 = 64 unidades.</p>
          <h2>Stock mínimo, de seguridad y máximo</h2>
          <ul><li><strong>De seguridad:</strong> venta diaria × días de reserva. Es el colchón: 8 × 3 = 24.</li><li><strong>Punto de reposición:</strong> con cuánto vuelves a comprar: 64. Muchos negocios lo llaman stock mínimo.</li><li><strong>Máximo:</strong> el de seguridad más lo que compras en cada pedido. Si pides 80, son 104.</li></ul>
          <h2>Cómo elegir los días de reserva</h2>
          <ul><li>Mira el peor atraso reciente del proveedor, no el promedio.</li><li>Sube la reserva en los productos que nunca pueden faltar.</li><li>Bájala en los caros o de poca rotación.</li></ul>
          <h2>Cuándo no usarla</h2>
          <p>Si un producto se vende solo por temporadas, el promedio diario engaña. Calcula con las ventas de esa misma temporada.</p>
          <p>La <Link href="/recursos/plantilla-inventario-excel">plantilla de inventario en Excel</Link> marca sola lo que llegó a su mínimo.</p>
          <p>Para llevarlo a la práctica, lee <Link href="/blog/como-controlar-inventario-pequena-empresa">cómo controlar el inventario de una pequeña empresa</Link>.</p>
        </div>
      </div>
      <CierreCta titulo="Pon el mínimo y mira solo lo que falta." texto="Inventario te muestra en una lista lo que llegó a su punto de reposición." app="inventario" />
    </>
  );
}
