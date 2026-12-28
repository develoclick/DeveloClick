import Link from "next/link";
import { td, th } from "@/componentes/panel/piezas";
import { dinero, fechaCorta } from "@/lib/formato";
import type { FilaVenta } from "./datos";

export function TablaVentas({ ventas, sinCliente }: { ventas: FilaVenta[]; sinCliente?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>Venta</th>
          {!sinCliente && <th scope="col" className={th}>Cliente</th>}
          <th scope="col" className={`${th} hidden md:table-cell`}>Fecha</th>
          <th scope="col" className={`${th} hidden lg:table-cell`}>Vendió</th>
          <th scope="col" className={`${th} text-right`}>Total</th>
        </tr></thead>
        <tbody>{ventas.map((v) => (
          <tr key={v.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}><Link href={`/dashboard/ventas/${v.id}`} className="font-medium whitespace-nowrap hover:text-rojo">{v.code}</Link>{v.external_document && <span className="block text-sm break-words text-gris">{v.external_document}</span>}
              {v.status === "voided" ? <span className="block text-sm text-rojo">Anulada</span> : v.credit > 0 && <span className="block text-sm text-ambar">Al crédito</span>}
              {v.status !== "voided" && v.returned_total > 0 && <span className="block text-sm text-gris">{v.returned_total >= v.total ? "Devuelta" : `Devuelto ${dinero(v.returned_total, v.currency)}`}</span>}
              <span className="block text-sm text-gris md:hidden">{fechaCorta(v.sold_on)}</span></td>
            {!sinCliente && <td className={td}>{v.customer_name ?? <span className="text-gris">Sin cliente</span>}</td>}
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(v.sold_on)}</td>
            <td className={`${td} hidden text-gris lg:table-cell`}>{v.created_by_email ?? "Cuenta eliminada"}</td>
            <td className={`${td} text-right whitespace-nowrap tabular-nums ${v.status === "voided" ? "text-gris line-through" : ""}`}>{dinero(v.total, v.currency)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
