import { describe, expect, it } from "vitest";
import {
  HORAS_COM_DUAS_PESSOAS,
  HORAS_COM_TRES_PESSOAS,
  MINIMO_DE_HORAS,
  horasEstimadas,
  horasPorTipologiaEmTexto,
  intervaloDeHoras,
} from "./tabela-das-mudancas";

/*
 * d192b (02-12-2026, o CEO e o dono): «alguns móveis» (a mudança mais pequena)
 * passa de 3 h a 2 h, com 2 e com 3 pessoas, para o simulador estimar o mínimo
 * publicado e não 3 h. As outras casas (T0 3–4 h, T1 4–5 h…) não mudam.
 */
describe("d192b — a mudança mais pequena estima o mínimo", () => {
  it("«alguns móveis» são 2 h, com 2 e com 3 pessoas", () => {
    expect(HORAS_COM_TRES_PESSOAS.itens).toEqual([2, 2]);
    expect(HORAS_COM_DUAS_PESSOAS.itens).toEqual([2, 2]);
  });

  it("a estimativa sem tipologia ou de alguns móveis é o mínimo publicado", () => {
    expect(horasEstimadas("itens", false, 2)).toBe(MINIMO_DE_HORAS);
    expect(horasEstimadas(null)).toBe(MINIMO_DE_HORAS);
    expect(intervaloDeHoras("itens", false, 2)).toEqual([MINIMO_DE_HORAS, MINIMO_DE_HORAS]);
  });

  it("as outras casas ficam como estavam", () => {
    expect(HORAS_COM_TRES_PESSOAS.T0).toEqual([3, 4]);
    expect(HORAS_COM_TRES_PESSOAS.T1).toEqual([4, 5]);
    expect(HORAS_COM_DUAS_PESSOAS.T0).toEqual([4, 5]);
    expect(HORAS_COM_DUAS_PESSOAS.T1).toEqual([5, 6.5]);
  });

  it("o texto da tabela das horas diz 2 h para alguns móveis", () => {
    expect(horasPorTipologiaEmTexto(2)).toMatch(/^alguns móveis 2 h · /);
    expect(horasPorTipologiaEmTexto(3)).toMatch(/^alguns móveis 2 h · /);
  });
});
