/** Arranca Next (dev, build o start) contra el emulador: `node tests/emulador/web.mts dev`. */
import { spawn } from "node:child_process";
import { ENTORNO, PUERTO_WEB } from "./entorno.mts";

const orden = process.argv[2] ?? "dev";
const args = ["node_modules/next/dist/bin/next", orden, ...(orden === "build" ? [] : ["-p", String(PUERTO_WEB)])];
const hijo = spawn(process.execPath, args, { stdio: "inherit", env: { ...process.env, ...ENTORNO } });
hijo.on("exit", (c) => process.exit(c ?? 1));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => hijo.kill(s));
