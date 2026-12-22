import { Boxes, CalendarClock, FileText, Users } from "lucide-react";
import type { App } from "@/lib/catalogo";

const ICONOS = { cajas: Boxes, documento: FileText, personas: Users, calendario: CalendarClock };

export function IconoApp({ icono, className = "size-6" }: { icono: App["icono"]; className?: string }) {
  const I = ICONOS[icono];
  return <I aria-hidden className={className} strokeWidth={1.6} />;
}
