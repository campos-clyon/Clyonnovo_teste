import { describe, it, expect, vi, beforeEach } from "vitest";

const limitar = vi.fn();
vi.mock("@/lib/limite-rota-publica", () => ({ limitarRotaPublica: (...a: unknown[]) => limitar(...a) }));
vi.mock("@/lib/db", () => ({
  getSimulatorSettings: vi.fn(async () => [
    { key: "hora_base", category: "x", unit: "€", value: 1, label: "interno", description: "interno" },
    { key: "custo_km", category: "x", unit: "€", value: 9, label: "", description: "" },
  ]),
}));

import { GET } from "@/app/api/simulador/settings/route";
import { DEPOIS_DO_MODELO, comORelogioEm } from "./relogio-dos-testes";

describe("d30) /api/simulador/settings tem limite de pedidos", () => {
  comORelogioEm(DEPOIS_DO_MODELO);
  beforeEach(() => limitar.mockReset());

  it("passa pelo limite com o nome da rota", async () => {
    limitar.mockResolvedValue({ erro: null });
    const res = await GET(new Request("http://localhost/api/simulador/settings"));
    expect(limitar).toHaveBeenCalledTimes(1);
    expect(limitar.mock.calls[0][1]).toBe("simulador-settings");
    const corpo = await res.json();
    expect(corpo.settings.map((s: { key: string }) => s.key)).toEqual(["hora_base"]);
  });

  it("devolve 429 quando o limite estoira, sem tocar na base", async () => {
    limitar.mockResolvedValue({ erro: new Response(JSON.stringify({ ok: false }), { status: 429 }) });
    const res = await GET(new Request("http://localhost/api/simulador/settings"));
    expect(res.status).toBe(429);
  });
});
