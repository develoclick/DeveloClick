"use client";

import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { WHATSAPP } from "@/lib/site";

/** Botón fijo de la web pública. El mensaje dice de qué página viene: así se sabe qué le interesa. */
export function BotonWhatsapp({ mensajes, general }: { mensajes: Record<string, string>; general: string }) {
  const ruta = usePathname();
  if (!WHATSAPP) return null;
  return (
    <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensajes[ruta] ?? general)}`} target="_blank" rel="noopener"
      className="fixed right-4 bottom-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-verde px-5 font-medium text-white shadow-captura transition-transform hover:-translate-y-0.5 focus-visible:outline-offset-4 motion-reduce:transition-none print:hidden">
      <MessageCircle aria-hidden className="size-5" />WhatsApp<span className="sr-only"> (se abre en otra ventana)</span>
    </a>
  );
}
