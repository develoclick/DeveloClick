import { z } from "zod";
import { telefonoCompleto } from "@/lib/telefono";
import { correo, opcional, texto } from "./comun";

const ENLACE = /https?:|www\.|\w\.[a-z]{2,}\//i;
const SIN_ENLACES = "Escríbelo sin enlaces ni direcciones web";

/**
 * Los envíos automáticos ponen enlaces en el nombre, que después saldrían en nuestro correo de confirmación,
 * y no pasan por la página, así que llegan sin `entrada`. Se responde con un error y no en silencio:
 * si alguna vez es una persona, puede corregirlo.
 */
export const esquemaLead = z.object({
  nombre: texto(2, 120, "Escribe tu nombre").refine((v) => !ENLACE.test(v), SIN_ENLACES),
  correo,
  pais: opcional(4),
  telefono: opcional(30),
  empresa: opcional(120),
  sector: opcional(60),
  app: opcional(60),
  mensaje: opcional(2000),
  fuente: opcional(120),
  entrada: opcional(300),
}).transform(({ pais, ...l }, ctx) => {
  if (l.mensaje && !l.entrada && ENLACE.test(l.mensaje)) ctx.addIssue({ code: "custom", path: ["mensaje"], message: SIN_ENLACES });
  if (!l.telefono) return l;
  const t = telefonoCompleto(l.telefono, pais);
  if ("error" in t) { ctx.addIssue({ code: "custom", path: ["telefono"], message: t.error }); return l; }
  return { ...l, telefono: t.numero };
});
export type Lead = z.infer<typeof esquemaLead>;
