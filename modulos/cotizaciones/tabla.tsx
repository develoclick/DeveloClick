import Link from "next/link";
import { td, th } from "@/componentes/panel/piezas";
import { clases } from "@/lib/clases";
import { dinero, fechaCorta } from "@/lib/formato";
import type { FilaCotizacion } from "./datos";
import { ESTADOS, type EstadoCotizacion } from "./estados";

export function EtiquetaCotizacion({ estado }: { estado: EstadoCotizacion }) {
  return <span className={clases("font-medium whitespace-nowrap", ESTADOS[estado].clase)}>{ESTADOS[estado].texto}</span>;
}

export function TablaCotizaciones({ cotizaciones, sinCliente }: { cotizaciones: FilaCotizacion[]; sinCliente?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>{sinCliente ? "Cotización" : "Cliente"}</th>
          <th scope="col" className={th}>Estado</th>
          <th scope="col" className={`${th} hidden md:table-cell`}>Válida hasta</th>
          <th scope="col" className={`${th} hidden lg:table-cell`}>Próxima acción</th>
          <th scope="col" className={`${th} text-right`}>Total</th>
        </tr></thead>
        <tbody>{cotizaciones.map((c) => (
          <tr key={c.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}>
              <Link href={`/dashboard/cotizaciones/${c.id}`} className="font-medium hover:text-rojo">{sinCliente ? (c.code ?? "Borrador") : c.customer_name}</Link>
              <span className="block text-sm text-gris">{[!sinCliente && (c.code ?? `Creada el ${fechaCorta(c.created_at)}`), c.subject].filter(Boolean).join(" · ")}</span>
            </td>
            <td className={td}><EtiquetaCotizacion estado={c.state} />{c.expiring && <span className="block text-sm text-ambar">Por vencer</span>}</td>
            <td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(c.valid_until)}</td>
            <td className={`${td} hidden lg:table-cell`}>{c.next_action && <><span className={c.follow_up ? "text-rojo" : ""}>{c.next_action}</span><span className="block text-sm text-gris">{c.next_action_on && fechaCorta(c.next_action_on)}</span></>}</td>
            <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(c.total, c.currency)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
