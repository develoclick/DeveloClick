import { z } from "zod";
import { correo, opcional, texto } from "./comun";

export const esquemaLead = z.object({
  nombre: texto(2, 120, "Escribe tu nombre"),
  correo,
  telefono: opcional(30),
  empresa: opcional(120),
  sector: opcional(60),
  app: opcional(60),
  mensaje: opcional(2000),
  fuente: opcional(120),
  entrada: opcional(300),
});
export type Lead = z.infer<typeof esquemaLead>;
