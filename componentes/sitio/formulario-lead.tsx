"use client";

import { track } from "@vercel/analytics";
import { useActionState, useEffect, useRef } from "react";
import { Area, Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { evento } from "@/lib/analitica";
import { enviarLead } from "@/lib/leads";

const APPS = [
  ["inventario", "Inventario"], ["cotizaciones", "Cotizaciones"], ["ventas", "Clientes y ventas"],
  ["cuentas-por-cobrar", "Cuentas por cobrar"], ["links-de-pago", "Links de pago"], ["implementacion", "Implementación o ajuste a medida"], ["otra", "Otra cosa"],
];
const SECTORES = [["ferreterias", "Ferretería"], ["distribuidoras", "Distribuidora o mayorista"], ["librerias", "Librería o útiles de oficina"], ["repuestos", "Repuestos o autopartes"], ["limpieza-y-embalaje", "Limpieza o embalaje"], ["tienda", "Tienda o comercio"], ["servicios", "Empresa de servicios"], ["restaurante", "Restaurante"], ["taller", "Taller"], ["otro", "Otro"]];

export function FormularioLead({ app }: { app?: string }) {
  const [estado, accion] = useActionState(enviarLead, {});
  const form = useRef<HTMLFormElement>(null);
  const v = estado.valores ?? {};
  const e = estado.errores ?? {};

  // La página es estática: los parámetros del enlace se leen en el navegador.
  useEffect(() => {
    const f = form.current;
    if (!f) return;
    const q = new URLSearchParams(location.search);
    const poner = (nombre: string, valor: string | null) => {
      const c = f.elements.namedItem(nombre);
      if (valor && (c instanceof HTMLSelectElement || c instanceof HTMLInputElement || c instanceof HTMLTextAreaElement) && !c.value) c.value = valor;
    };
    poner("app", q.get("app") ?? (q.get("plan") && "inventario"));
    poner("sector", q.get("sector"));
    if (q.get("plan")) poner("mensaje", `Me interesa el plan ${q.get("plan")}.`);
    try {
      const o = JSON.parse(sessionStorage.getItem("dc_origen") ?? "{}");
      poner("fuente", o.fuente);
      poner("entrada", o.entrada);
    } catch { /* sin almacenamiento */ }
  }, []);

  useEffect(() => { if (estado.ok) { track("lead_enviado"); evento("generate_lead"); } }, [estado.ok]);

  if (estado.ok) {
    return (
      <div role="status" className="self-start rounded-panel border border-verde/30 bg-white p-8">
        <h2 className="titulo-2">Recibimos tu solicitud.</h2>
        <p className="mt-3 text-gris">Te responderemos al correo que dejaste. Si no lo ves, revisa la carpeta de spam.</p>
      </div>
    );
  }

  return (
    <form ref={form} action={accion} noValidate className="rounded-panel border border-borde-fuerte bg-white p-6 shadow-panel sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo name="nombre" etiqueta="Nombre" autoComplete="name" defaultValue={v.nombre} error={e.nombre} />
        <Campo name="empresa" etiqueta="Empresa" opcional autoComplete="organization" defaultValue={v.empresa} error={e.empresa} />
        <Campo name="correo" type="email" etiqueta="Correo" autoComplete="email" defaultValue={v.correo} error={e.correo} />
        <Campo name="telefono" type="tel" etiqueta="Teléfono o WhatsApp" opcional autoComplete="tel" defaultValue={v.telefono} error={e.telefono} />
        {app ? <input type="hidden" name="app" value={app} /> : (
          <Selector name="app" etiqueta="¿Qué te interesa?" defaultValue={v.app ?? ""}>
            <option value="">Elige una opción</option>
            {APPS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </Selector>
        )}
        <Selector name="sector" etiqueta="Tipo de negocio" defaultValue={v.sector ?? ""}>
          <option value="">Elige una opción</option>
          {SECTORES.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
        </Selector>
        <Area name="mensaje" etiqueta="¿Cómo lo resuelves hoy?" opcional className="sm:col-span-2" placeholder="Por ejemplo: llevamos 600 productos en Excel y tres personas lo editan." defaultValue={v.mensaje} error={e.mensaje} />
      </div>
      <div aria-hidden className="absolute -left-[9999px]"><label>No completar<input name="web" tabIndex={-1} autoComplete="off" /></label></div>
      <input type="hidden" name="fuente" /><input type="hidden" name="entrada" />
      {estado.mensaje && <div className="mt-5"><Aviso>{estado.mensaje}</Aviso></div>}
      <Enviar enviando="Enviando…" className="mt-6 w-full">Enviar solicitud</Enviar>
      <p className="mt-3 text-sm text-gris">Usamos tus datos solo para responderte. <a href="/privacidad" className="underline underline-offset-4">Política de privacidad</a>.</p>
    </form>
  );
}
