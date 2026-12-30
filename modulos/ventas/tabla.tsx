import Link from "next/link";
import { td, th } from "@/componentes/panel/piezas";
import { clases } from "@/lib/clases";
import { dinero, fechaCorta } from "@/lib/formato";
import { resumenComprobante, type DocumentoBreve } from "@/modulos/facturacion/resumen";
import { COBROS } from "./cobro";
import type { FilaVenta } from "./datos";

function Comprobante({ v, documentos }: { v: FilaVenta; documentos?: DocumentoBreve[] }) {
  const c = resumenComprobante(v, documentos);
  return <><span className={clases(c.texto === v.external_document ? "break-words" : "whitespace-nowrap", c.texto === "Sin comprobante" && "text-gris")}>{c.texto}</span>{c.detalle && <span className={`block text-sm ${c.clase}`}>{c.detalle}</span>}</>;
}

/** Con `documentos`, agrega la columna de boleta o factura. */
export function TablaVentas({ ventas, sinCliente, documentos }: { ventas: FilaVenta[]; sinCliente?: boolean; documentos?: Map<string, DocumentoBreve[]> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>Venta</th>
          {!sinCliente && <th scope="col" className={th}>Cliente</th>}
          {documentos && <th scope="col" className={`${th} hidden md:table-cell`}>Comprobante</th>}
          <th scope="col" className={`${th} hidden md:table-cell`}>Fecha</th>
          <th scope="col" className={`${th} hidden lg:table-cell`}>Vendió</th>
          <th scope="col" className={`${th} text-right`}>Total</th>
        </tr></thead>
        <tbody>{ventas.map((v) => (
          <tr key={v.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}><Link href={`/dashboard/ventas/${v.id}`} className="font-medium whitespace-nowrap hover:text-rojo">{v.code}</Link>{!documentos && v.external_document && <span className="block text-sm break-words text-gris">{v.external_document}</span>}
              <span className={`block text-sm ${COBROS[v.collection].clase}`}>{COBROS[v.collection].texto}</span>
              {v.status !== "voided" && v.returned_total > 0 && <span className="block text-sm text-gris">{v.returned_total >= v.total ? "Devuelta" : `Devuelto ${dinero(v.returned_total, v.currency)}`}</span>}
              <span className="block text-sm text-gris md:hidden">{fechaCorta(v.sold_on)}</span>
              {documentos && <span className="mt-1 block text-sm md:hidden"><Comprobante v={v} documentos={documentos.get(v.id)} /></span>}</td>
            {!sinCliente && <td className={td}>{v.customer_name ?? <span className="text-gris">Sin cliente</span>}</td>}
            {documentos && <td className={`${td} hidden md:table-cell`}><Comprobante v={v} documentos={documentos.get(v.id)} /></td>}
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(v.sold_on)}</td>
            <td className={`${td} hidden text-gris lg:table-cell`}>{v.created_by_email ?? "Cuenta eliminada"}</td>
            <td className={`${td} text-right whitespace-nowrap tabular-nums ${v.status === "voided" ? "text-gris line-through" : ""}`}>{dinero(v.total, v.currency)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
