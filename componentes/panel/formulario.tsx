"use client";

import { createContext, useActionState, useContext, type ComponentProps, type ReactNode } from "react";
import { Area, Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import type { Estado } from "@/lib/validacion/comun";

const Contexto = createContext<Estado>({});

/**
 * Formulario sobre una Server Action. Si falla, conserva lo escrito y muestra
 * cada error junto a su campo; funciona también antes de cargar JavaScript.
 */
export function Formulario({ accion, children, className, ocultarAlTerminar }: {
  accion: (e: Estado, d: FormData) => Promise<Estado>; children: ReactNode; className?: string; ocultarAlTerminar?: boolean;
}) {
  const [estado, enviar] = useActionState(accion, {});
  if (estado.ok && ocultarAlTerminar) return <Aviso tipo="ok">{estado.mensaje}</Aviso>;
  return (
    <Contexto value={estado}>
      <form action={enviar} noValidate className={clases("space-y-5", className)}>
        {estado.mensaje && <Aviso tipo={estado.ok ? "ok" : "error"}>{estado.mensaje}</Aviso>}
        {children}
      </form>
    </Contexto>
  );
}

function useCampo(name: string, inicial: ComponentProps<"input">["defaultValue"]) {
  const e = useContext(Contexto);
  return { error: e.errores?.[name], defaultValue: e.valores?.[name] ?? inicial };
}

export function CampoF(p: ComponentProps<typeof Campo>) { return <Campo {...p} {...useCampo(p.name, p.defaultValue)} />; }
export function AreaF(p: ComponentProps<typeof Area>) { return <Area {...p} {...useCampo(p.name, p.defaultValue)} />; }
export function SelectorF(p: ComponentProps<typeof Selector>) { return <Selector {...p} {...useCampo(p.name, p.defaultValue)} />; }
