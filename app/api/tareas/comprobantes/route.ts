import { correrTarea } from "@/lib/tareas";
import { consultarPendientes } from "@/modulos/facturacion/diaria";

export const maxDuration = 60;

export const GET = (request: Request) => correrTarea(request, "Comprobantes", consultarPendientes);
