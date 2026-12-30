import Link from "next/link";
import type { ReactNode } from "react";
import { clases } from "@/lib/clases";
import { cantidad } from "@/lib/formato";
import { ETAPAS, TONO_ETAPA, type Etapa } from "@/modulos/interno/datos";

export function InsigniaEtapa({ etapa }: { etapa: Etapa }) {
  return <span className={clases("inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap", TONO_ETAPA[etapa])}>{ETAPAS[etapa]}</span>;
}

/** Barras con el valor al final. Un solo color: lo que se compara es el largo. */
export function Barras({ filas }: { filas: { id: string; texto: ReactNode; valor: number; nota?: string; href?: string }[] }) {
  const max = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <ul className="space-y-3.5 p-5">
      {filas.map((f) => (
        <li key={f.id}>
          <div className="flex items-baseline justify-between gap-4 text-[0.9375rem]">
            <span className="min-w-0">{f.href ? <Link href={f.href} className="font-medium hover:text-rojo">{f.texto}</Link> : <span className="font-medium">{f.texto}</span>}{f.nota && <span className="text-sm text-gris"> · {f.nota}</span>}</span>
            <span className="font-semibold tabular-nums">{cantidad(f.valor)}</span>
          </div>
          <div aria-hidden className="mt-1.5 h-2">{f.valor > 0 && <div className="h-full rounded-r-[4px] bg-dato" style={{ width: `${Math.max(1, (f.valor / max) * 100)}%` }} />}</div>
        </li>
      ))}
    </ul>
  );
}

/** Una cifra con su cambio frente al período anterior, en unidades: con pocos clientes un porcentaje engaña. */
export function Cifra({ titulo, valor, antes, nota }: { titulo: string; valor: string | number; antes?: number; nota?: string }) {
  const cambio = antes === undefined || typeof valor !== "number" ? null : valor - antes;
  return (
    <div className="rounded-panel border border-borde bg-white px-5 py-4">
      <dt className="text-sm text-gris">{titulo}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{typeof valor === "number" ? cantidad(valor) : valor}</dd>
      {cambio !== null && <dd className={clases("mt-1 text-sm", cambio > 0 ? "text-verde" : cambio < 0 ? "text-rojo" : "text-gris")}>{cambio === 0 ? "Igual que antes" : `${cambio > 0 ? "▲" : "▼"} ${cantidad(Math.abs(cambio))} ${cambio > 0 ? "más" : "menos"} que antes`}</dd>}
      {nota && <dd className="mt-1 text-sm text-gris">{nota}</dd>}
    </div>
  );
}

export function Filtros({ etiqueta, opciones }: { etiqueta: string; opciones: { href: string; texto: string; n?: number; activo: boolean }[] }) {
  return (
    <nav aria-label={etiqueta} className="mb-5 flex flex-wrap gap-2">
      {opciones.map((o) => <Link key={o.href} href={o.href} aria-current={o.activo ? "true" : undefined} className={clases("inline-flex min-h-10 items-center gap-1.5 rounded-control border px-3 text-sm", o.activo ? "border-navy bg-navy text-white" : "border-borde-fuerte bg-white hover:border-navy")}>{o.texto}{o.n !== undefined && <span className={clases("tabular-nums", o.activo ? "text-white/75" : "text-gris")}>{o.n}</span>}</Link>)}
    </nav>
  );
}
