import Link from "next/link";
import { td, th } from "@/componentes/panel/piezas";
import { clases } from "@/lib/clases";
import { dinero, fechaCorta } from "@/lib/formato";
import type { Deuda } from "./datos";
import { atraso, ESTADOS } from "./estados";

export function EstadoDeEsta({ d }: { d: Pick<Deuda, "state" | "days_overdue"> }) {
  return <span className={clases("font-medium", ESTADOS[d.state].clase)}>{d.days_overdue > 0 ? atraso(d.days_overdue) : ESTADOS[d.state].texto}</span>;
}

export function TablaDeudas({ deudas, sinCliente }: { deudas: Deuda[]; sinCliente?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>{sinCliente ? "Deuda" : "Cliente"}</th>
          <th scope="col" className={th}>Estado</th>
          <th scope="col" className={`${th} hidden md:table-cell`}>Vence</th>
          <th scope="col" className={`${th} hidden lg:table-cell`}>Volver a llamar</th>
          <th scope="col" className={`${th} text-right`}>Falta pagar</th>
        </tr></thead>
        <tbody>{deudas.map((d) => (
          <tr key={d.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}><Link href={`/dashboard/cobranzas/${d.id}`} className="font-medium hover:text-rojo">{sinCliente ? d.concept : d.customer_name}</Link>{!sinCliente && <span className="block text-sm text-gris">{d.concept}</span>}</td>
            <td className={td}><EstadoDeEsta d={d} /></td>
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(d.due_on)}</td>
            <td className={`${td} hidden whitespace-nowrap tabular-nums lg:table-cell ${d.contact_today ? "text-rojo" : "text-gris"}`}>{d.next_contact_on ? fechaCorta(d.next_contact_on) : ""}</td>
            <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(d.balance, d.currency)}{d.paid > 0 && d.balance > 0 && <span className="block text-sm text-gris">de {dinero(d.amount, d.currency)}</span>}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
