import { PackageOpen, TrendingUp } from "lucide-react";
import Image from "next/image";
import { Red } from "@/componentes/ui/red";

const flotante = "absolute flex items-center gap-3 rounded-panel border border-white/15 bg-navy-soft px-4 py-3 text-left shadow-[0_20px_40px_-16px_rgb(0_0_0/0.8)]";

/** Mitad azul de las pantallas de acceso. La captura es del producto real, con datos ficticios. */
export function PanelMarca() {
  return (
    <aside aria-label="Sobre DeveloClick" className="oscuro relative hidden overflow-clip lg:block">
      <div aria-hidden className="resplandor absolute inset-0" />
      <Red className="-top-8 -right-10" />
      <Red className="-bottom-12 -left-16 rotate-180" />
      <div className="sticky top-0 flex min-h-dvh flex-col items-center justify-center px-10 py-8 text-center xl:px-16">
        <p className="rounded-full border border-rojo bg-rojo/25 px-4 py-1.5 text-sm font-medium">Inventario, ventas y cobranzas</p>
        <h2 className="titulo-2 mt-5 max-w-[17ch]">Tu negocio ordenado en un solo lugar.</h2>
        <p className="mt-3 max-w-[44ch] text-gris">Lo que tienes, lo que vendiste y lo que te deben, al día y a la vista de tu equipo.</p>
        <div className="relative mt-9 w-full max-w-[29rem] 2xl:max-w-[36rem]">
          <div className="overflow-hidden rounded-panel border border-white/20 bg-navy-soft shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
            <div aria-hidden className="flex gap-1.5 px-4 py-3">{["bg-rojo", "bg-white/35", "bg-white/20"].map((c) => <span key={c} className={`size-2.5 rounded-full ${c}`} />)}</div>
            <Image src="/producto/productos.png" alt="Lista de productos de Inventario con su stock, costo y precio." width={2400} height={1440} sizes="(min-width: 96rem) 576px, 464px" className="h-auto w-full" />
          </div>
          <div className={`${flotante} -right-4 -bottom-7 xl:-right-10`}>
            <TrendingUp aria-hidden className="size-5" />
            <p className="text-sm"><span className="block text-gris">Vendido este mes</span><strong className="text-base font-semibold tabular-nums">S/ 1,146.80</strong></p>
          </div>
          <div className={`${flotante} -bottom-12 -left-4 xl:-left-10`}>
            <PackageOpen aria-hidden className="size-5" />
            <p className="text-sm"><span className="block text-gris">Por reponer</span><strong className="font-semibold">Cemento: quedan 9</strong></p>
          </div>
        </div>
        <p className="mt-16 text-sm text-gris">Pantalla real, con datos ficticios.</p>
      </div>
    </aside>
  );
}
