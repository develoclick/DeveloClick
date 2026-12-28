import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Encabezado } from "@/componentes/panel/piezas";
import { fechaEn } from "@/lib/cotizacion";
import { estadoCaja } from "@/modulos/caja/datos";
import { exigirCompras, impuestoCompra, leerProveedor } from "@/modulos/compras/datos";
import { FormularioCompra } from "@/modulos/compras/formulario";
import { esId } from "@/modulos/cotizaciones/datos";
import { leerProducto, tarifaDe } from "@/modulos/inventario/datos";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Nueva compra" };

export default async function NuevaCompra({ searchParams }: { searchParams: Promise<{ proveedor?: string; producto?: string }> }) {
  const { supabase, empresa, apps, usuario, puedeEscribir, tope } = await exigirCompras();
  if (!puedeEscribir) redirect("/dashboard/compras");
  const { proveedor = "", producto = "" } = await searchParams;
  const [pr, p, i, caja] = await Promise.all([
    leerProveedor(supabase, empresa.id, proveedor), esId(producto) ? leerProducto(supabase, empresa.id, producto) : null, impuestoCompra(supabase, empresa),
    apps.includes("ventas") ? estadoCaja(supabase, empresa.id) : null,
  ]);
  const pais = PAISES.find((x) => x.codigo === empresa.country);
  return (
    <>
      <Encabezado titulo="Nueva compra" volver={{ href: "/dashboard/compras", texto: "Compras" }} descripcion="Sube el stock y deja actualizado el costo de cada producto." />
      <FormularioCompra clave={randomUUID()} pais={empresa.country} moneda={empresa.currency} fiscal={pais?.fiscal ?? "Identificación fiscal"} impuesto={pais?.impuesto ?? "Impuesto"} modo={i.modo} tasa={i.tasa}
        hoy={fechaEn(empresa.country)} vence={fechaEn(empresa.country, 30)} conPrecios={tope === null} conCaja={Boolean(caja?.session)} donde={`dc_compra_${empresa.id}_${usuario.id}_${proveedor}_${producto}`}
        proveedor={pr && !pr.archived_at ? { id: pr.id, nombre: pr.name, detalle: [pr.tax_id, pr.contact].filter(Boolean).join(" · ") } : null}
        producto={p && !p.archived_at ? { id: p.id, nombre: p.name, sku: p.sku, tarifa: tarifaDe(p), costo: p.cost ?? undefined, stock: p.stock } : null} />
    </>
  );
}
