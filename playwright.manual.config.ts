import base from "./playwright.config";

/** Capturas del manual oficial: la aplicación real, con datos ficticios. Ver docs/manual/README.md. */
// Como en producción: sin cuentas para pago manual configuradas.
process.env.SIN_DATOS_DE_PAGO = "1";
const config = { ...base, testDir: "tests/manual", projects: undefined };
export default config;
