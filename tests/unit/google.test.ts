import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/site", () => ({ PLATAFORMA_ACTIVA: true }));
import { googleActivo } from "@/lib/google";

const responde = (cuerpo: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(cuerpo), { status })));

describe("googleActivo", () => {
  beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon"); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("solo con Google encendido en Supabase", async () => {
    responde({ external: { google: true } });
    expect(await googleActivo()).toBe(true);
    responde({ external: { google: false, email: true } });
    expect(await googleActivo()).toBe(false);
  });
  it("ante una respuesta rara o una caída, no muestra el botón", async () => {
    responde({});
    expect(await googleActivo()).toBe(false);
    responde({ external: { google: true } }, 500);
    expect(await googleActivo()).toBe(false);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("sin red"); }));
    expect(await googleActivo()).toBe(false);
  });
});
