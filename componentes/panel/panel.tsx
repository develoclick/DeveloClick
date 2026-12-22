import type { ReactNode } from "react";

export function Panel({ titulo, children, accion }: { titulo?: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-panel border border-borde bg-white">
      {titulo && <div className="flex items-center justify-between gap-4 border-b border-borde px-5 py-3.5"><h2 className="font-semibold">{titulo}</h2>{accion}</div>}
      {children}
    </section>
  );
}
