import Link from "next/link";
import { td, th } from "@/componentes/panel/piezas";
import { dinero, fechaCorta } from "@/lib/formato";
import type { FilaCompra } from "./datos";

export function SaldoCompra({ c }: { c: FilaCompra }) {
  if (c.status === "voided") return <span className="text-rojo">Anulada</span>;
  if (!c.pending) return <span className="text-gris">Pagada</span>;
  return <span className={c.overdue ? "text-rojo" : "text-ambar"}>Debes {dinero(c.balance, c.currency)}, {c.overdue ? "venció" : "vence"} el {fechaCorta(c.due_on!)}</span>;
}

export function TablaCompras({ compras, sinProveedor }: { compras: FilaCompra[]; sinProveedor?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>Compra</th>
          {!sinProveedor && <th scope="col" className={th}>Proveedor</th>}
          <th scope="col" className={`${th} hidden md:table-cell`}>Fecha</th>
          <th scope="col" className={`${th} hidden md:table-cell`}>Pago</th>
          <th scope="col" className={`${th} text-right`}>Total</th>
        </tr></thead>
        <tbody>{compras.map((c) => (
          <tr key={c.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}><Link href={`/dashboard/compras/${c.id}`} className="font-medium whitespace-nowrap hover:text-rojo">{c.code}</Link>{c.document && <span className="block text-sm break-words text-gris">{c.document}</span>}
              <span className="block text-sm text-gris md:hidden">{fechaCorta(c.bought_on)}</span><span className="block text-sm md:hidden"><SaldoCompra c={c} /></span></td>
            {!sinProveedor && <td className={td}>{c.supplier_name ?? <span className="text-gris">Sin proveedor</span>}</td>}
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(c.bought_on)}</td>
            <td className={`${td} hidden text-sm md:table-cell`}><SaldoCompra c={c} /></td>
            <td className={`${td} text-right whitespace-nowrap tabular-nums ${c.status === "voided" ? "text-gris line-through" : ""}`}>{dinero(c.total, c.currency)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
