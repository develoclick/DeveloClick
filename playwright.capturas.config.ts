import base from "./playwright.config";

/** Capturas de producto para la web: la aplicación real con datos ficticios. */
const config = { ...base, testDir: "tests/capturas", projects: undefined };
export default config;
