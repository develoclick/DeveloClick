import Image from "next/image";
import simbolo from "@/public/imagenes/develoclick_simbolo.png";
import simboloClaro from "@/public/imagenes/develoclick_simbolo_light.png";

export function Logo({ claro = false }: { claro?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src={claro ? simboloClaro : simbolo} alt="" width={32} height={32} sizes="32px" loading="eager" />
      <span className="text-lg font-semibold tracking-[-0.02em]">DeveloClick</span>
    </span>
  );
}
