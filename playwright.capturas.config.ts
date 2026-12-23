import base from "./playwright.config";

/** Capturas de producto para la web: la aplicación real con datos ficticios. */
// La web muestra lo que hoy se ofrece: la facturación sigue apagada.
process.env.SIN_FACTURACION = "1";
const config = { ...base, testDir: "tests/capturas", projects: undefined };
export default config;
