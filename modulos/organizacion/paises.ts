/** `tasa` es la general de cada país: solo un valor inicial, cada empresa la confirma en sus ajustes. */
export const PAISES = [
  { codigo: "PE", nombre: "Perú", moneda: "PEN", fiscal: "RUC", impuesto: "IGV", tasa: 18 },
  { codigo: "MX", nombre: "México", moneda: "MXN", fiscal: "RFC", impuesto: "IVA", tasa: 16 },
  { codigo: "CO", nombre: "Colombia", moneda: "COP", fiscal: "NIT", impuesto: "IVA", tasa: 19 },
  { codigo: "CL", nombre: "Chile", moneda: "CLP", fiscal: "RUT", impuesto: "IVA", tasa: 19 },
  { codigo: "EC", nombre: "Ecuador", moneda: "USD", fiscal: "RUC", impuesto: "IVA", tasa: 15 },
  { codigo: "ES", nombre: "España", moneda: "EUR", fiscal: "NIF", impuesto: "IVA", tasa: 21 },
] as const;
