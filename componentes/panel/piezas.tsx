import Link from "next/link";
import type { ReactNode } from "react";
import { estiloBoton } from "@/componentes/ui/boton";
import { cantidad, fechaHora } from "@/lib/formato";
import { TIPOS_MOVIMIENTO, type Movimiento } from "@/modulos/inventario/datos";

export function Encabezado({ titulo, descripcion, volver, children }: { titulo: string; descripcion?: ReactNode; volver?: { href: string; texto: string }; children?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {volver && <Link href={volver.href} className="mb-2 inline-block text-sm text-gris underline underline-offset-4 hover:text-navy">{volver.texto}</Link>}
        <h1 className="text-[1.625rem] leading-tight font-semibold tracking-[-0.02em]">{titulo}</h1>
        {descripcion && <p className="mt-1.5 max-w-[65ch] text-gris">{descripcion}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </div>
  );
}

export function Panel({ titulo, children, accion }: { titulo?: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-panel border border-borde bg-white">
      {titulo && <div className="flex items-center justify-between gap-4 border-b border-borde px-5 py-3.5"><h2 className="font-semibold">{titulo}</h2>{accion}</div>}
      {children}
    </section>
  );
}

export function Vacio({ titulo, texto, children }: { titulo: string; texto: string; children?: ReactNode }) {
  return (
    <div className="px-5 py-14 text-center">
      <h3 className="titulo-3">{titulo}</h3>
      <p className="mx-auto mt-2 max-w-[46ch] text-gris">{texto}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

export function Paginas({ pagina, hayMas, enlace }: { pagina: number; hayMas: boolean; enlace: (p: number) => string }) {
  if (pagina === 1 && !hayMas) return null;
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-4 border-t border-borde px-5 py-3">
      {pagina > 1 ? <Link href={enlace(pagina - 1)} className={estiloBoton("secundario")}>Anterior</Link> : <span />}
      <span className="text-sm text-gris">Página {pagina}</span>
      {hayMas ? <Link href={enlace(pagina + 1)} className={estiloBoton("secundario")}>Siguiente</Link> : <span />}
    </nav>
  );
}

export const th = "px-3 py-2.5 text-left text-sm font-medium text-gris whitespace-nowrap first:pl-5 last:pr-5";
export const td = "px-3 py-3 align-top first:pl-5 last:pr-5";

export function TablaMovimientos({ movimientos, conProducto }: { movimientos: Movimiento[]; conProducto?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>
          <th scope="col" className={th}>Fecha</th>
          {conProducto && <th scope="col" className={th}>Producto</th>}
          <th scope="col" className={th}>Movimiento</th>
          <th scope="col" className={`${th} text-right`}>Cantidad</th>
          <th scope="col" className={`${th} text-right`}>Saldo</th>
          <th scope="col" className={`${th} hidden md:table-cell`}>Registrado por</th>
        </tr></thead>
        <tbody>
          {movimientos.map((m) => (
            <tr key={m.id} className="border-b border-borde last:border-0">
              <td className={`${td} text-gris whitespace-nowrap tabular-nums`}>{fechaHora(m.created_at)}</td>
              {conProducto && <td className={td}><Link href={`/dashboard/inventario/${m.product_id}`} className="font-medium hover:text-rojo">{m.product_name}</Link></td>}
              <td className={td}>{TIPOS_MOVIMIENTO[m.type]}{m.note && m.type !== "initial" && <span className="block text-sm text-gris">{m.note}</span>}</td>
              <td className={`${td} text-right tabular-nums ${m.quantity < 0 ? "text-rojo" : "text-verde"}`}>{m.quantity > 0 ? "+" : "−"}{cantidad(Math.abs(m.quantity))}</td>
              <td className={`${td} text-right font-medium tabular-nums`}>{cantidad(m.stock_after)}</td>
              <td className={`${td} hidden text-gris md:table-cell`}>{m.created_by_email ?? "Cuenta eliminada"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
