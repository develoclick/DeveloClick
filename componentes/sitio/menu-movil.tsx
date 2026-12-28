"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function MenuMovil({ enlaces }: { enlaces: { href: string; texto: string }[] }) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <div className="min-[1140px]:hidden" onKeyDown={(e) => e.key === "Escape" && cerrar()}>
      <button
        type="button" aria-expanded={abierto} aria-controls="menu-movil" onClick={() => setAbierto(!abierto)}
        className="-mr-2 grid size-11 place-items-center"
      >
        {abierto ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        <span className="sr-only">{abierto ? "Cerrar menú" : "Abrir menú"}</span>
      </button>
      {abierto && (
        <nav id="menu-movil" aria-label="Menú" className="absolute inset-x-0 top-full border-b border-borde bg-white px-5 pb-5 shadow-panel">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href} onClick={cerrar} className="block border-t border-borde py-3.5 text-base font-medium first:border-0">
              {e.texto}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
