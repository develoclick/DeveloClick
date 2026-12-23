import type { ComponentProps, ReactNode } from "react";
import { clases } from "@/lib/clases";

export const estiloControl =
  "w-full rounded-control border border-borde-fuerte bg-white px-3 py-2.5 text-base text-navy placeholder:text-gris/70 focus:border-navy focus:outline-2 focus:outline-offset-0 focus:outline-navy/15 aria-invalid:border-rojo";

type Comun = { etiqueta: string; ayuda?: ReactNode; error?: string; opcional?: boolean; className?: string };

function Marco({ id, etiqueta, ayuda, error, opcional, className, children }: Comun & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {etiqueta} {opcional && <span className="font-normal text-gris">(opcional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-nota`} className="mt-1.5 text-sm text-rojo">{error}</p>
      ) : (
        ayuda && <p id={`${id}-nota`} className="mt-1.5 text-sm text-gris">{ayuda}</p>
      )}
    </div>
  );
}

const aria = (id: string, p: Comun) => ({
  "aria-invalid": p.error ? true : undefined,
  "aria-describedby": p.error || p.ayuda ? `${id}-nota` : undefined,
});

/** `icono` va dentro, a la izquierda; `accesorio` es un control a la derecha, como «Mostrar». */
export function Campo({ etiqueta, ayuda, error, opcional, className, icono, accesorio, ...p }: Comun & Omit<ComponentProps<"input">, "className"> & { name: string; icono?: ReactNode; accesorio?: ReactNode }) {
  const id = p.id ?? p.name;
  const m = { etiqueta, ayuda, error, opcional, className };
  const control = <input {...p} id={id} {...aria(id, m)} className={clases(estiloControl, Boolean(icono) && "!pl-11", Boolean(accesorio) && "!pr-28")} />;
  return (
    <Marco id={id} {...m}>
      {icono || accesorio ? (
        <div className="relative">
          {control}
          {icono && <span className="pointer-events-none absolute inset-y-0 left-0 grid w-11 place-items-center text-gris">{icono}</span>}
          {accesorio && <span className="absolute inset-y-0 right-0">{accesorio}</span>}
        </div>
      ) : control}
    </Marco>
  );
}

export function Area({ etiqueta, ayuda, error, opcional, className, ...p }: Comun & Omit<ComponentProps<"textarea">, "className"> & { name: string }) {
  const id = p.id ?? p.name;
  const m = { etiqueta, ayuda, error, opcional, className };
  return <Marco id={id} {...m}><textarea rows={4} {...p} id={id} {...aria(id, m)} className={estiloControl} /></Marco>;
}

/** La key remonta el control al cambiar su valor inicial: React no lo actualiza
 *  solo y, tras un error de validación, se perdía lo elegido. */
export function Selector({ etiqueta, ayuda, error, opcional, className, children, ...p }: Comun & Omit<ComponentProps<"select">, "className"> & { name: string }) {
  const id = p.id ?? p.name;
  const m = { etiqueta, ayuda, error, opcional, className };
  return <Marco id={id} {...m}><select key={String(p.defaultValue)} {...p} id={id} {...aria(id, m)} className={estiloControl}>{children}</select></Marco>;
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "ok" | "info"; children: ReactNode }) {
  return (
    <div
      role={tipo === "error" ? "alert" : "status"}
      className={clases(
        "rounded-control border px-4 py-3 text-sm",
        tipo === "error" && "border-rojo/30 bg-rojo-tenue text-rojo-oscuro",
        tipo === "ok" && "border-verde/30 bg-verde/5 text-verde",
        tipo === "info" && "border-borde-fuerte bg-fondo text-navy",
      )}
    >
      {children}
    </div>
  );
}
