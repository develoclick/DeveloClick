import Link from "next/link";
import { td, th } from "@/componentes/panel/piezas";
import { clases } from "@/lib/clases";
import { dinero, fechaCorta } from "@/lib/formato";
import type { LinkPago } from "./datos";
import { ESTADOS } from "./estados";

export function TablaLinks({ links }: { links: LinkPago[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>Concepto</th>
          <th scope="col" className={th}>Estado</th>
          <th scope="col" className={`${th} hidden md:table-cell`}>Creado</th>
          <th scope="col" className={`${th} hidden md:table-cell`}>Vence</th>
          <th scope="col" className={`${th} text-right`}>Importe</th>
        </tr></thead>
        <tbody>{links.map((l) => (
          <tr key={l.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}><Link href={`/dashboard/links/${l.id}`} className="font-medium hover:text-rojo">{l.concept}</Link>{l.customer_name && <span className="block text-sm text-gris">{l.customer_name}</span>}</td>
            <td className={td}><span className={clases("font-medium", ESTADOS[l.state].clase)}>{ESTADOS[l.state].texto}</span></td>
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(l.created_at)}</td>
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(l.expires_on)}</td>
            <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(l.amount, l.currency)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
