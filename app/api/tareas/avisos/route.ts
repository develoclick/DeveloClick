import { correrTarea } from "@/lib/tareas";
import { enviarAvisos } from "@/modulos/pagos/avisos";

export const maxDuration = 60;

export const GET = (request: Request) => correrTarea(request, "Avisos", enviarAvisos);
