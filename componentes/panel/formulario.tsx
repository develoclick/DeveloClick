"use client";

import { createContext, useActionState, useContext, useEffect, useMemo, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { Area, Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { medirRegistro } from "@/lib/analitica";
import { conAviso } from "@/lib/avisos";
import { clases } from "@/lib/clases";
import type { Estado } from "@/lib/validacion/comun";

const Contexto = createContext<Estado>({});
const nunca = () => () => {};

/**
 * Formulario sobre una Server Action. Si falla, conserva lo escrito y muestra
 * cada error junto a su campo; funciona también antes de cargar JavaScript.
 * El resultado sale como aviso flotante. Los errores quedan además aquí, para
 * corregir con calma; lo que salió bien, solo si se pide con `dejarAviso`.
 */
export function Formulario({ accion, children, className, ocultarAlTerminar, dejarAviso, alIrse, esRegistro }: {
  accion: (e: Estado, d: FormData) => Promise<Estado>; children: ReactNode; className?: string; ocultarAlTerminar?: boolean; dejarAviso?: boolean;
  /** Aviso para las acciones que, al salir bien, llevan a otra página. */ alIrse?: string;
  /** Al crear la cuenta, avisa a la medición si la persona lo permitió. */ esRegistro?: boolean;
}) {
  // Hasta que carga JavaScript viaja la acción original: así el formulario ya sirve.
  const listo = useSyncExternalStore(nunca, () => true, () => false);
  const avisada = useMemo(() => conAviso(accion, alIrse), [accion, alIrse]);
  const [estado, enviar] = useActionState(listo ? avisada : accion, {});
  useEffect(() => { if (esRegistro && estado.ok) medirRegistro(); }, [esRegistro, estado.ok]);
  if (estado.ok && ocultarAlTerminar) return <Aviso tipo="ok">{estado.mensaje}</Aviso>;
  return (
    <Contexto value={estado}>
      <form action={enviar} noValidate className={clases("space-y-5", className)}>
        {estado.mensaje && (!estado.ok || dejarAviso) && <Aviso tipo={estado.ok ? "ok" : "error"}>{estado.mensaje}</Aviso>}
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
