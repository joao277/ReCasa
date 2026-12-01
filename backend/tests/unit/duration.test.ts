import { describe, expect, it } from "vitest";
import { durationToMilliseconds } from "../../src/utils/duration.js";

describe("durationToMilliseconds", () => {
  it("converte segundos para milissegundos", () => {
    expect(durationToMilliseconds("30s")).toBe(30_000);
  });

  it("converte minutos para milissegundos", () => {
    expect(durationToMilliseconds("15m")).toBe(900_000);
  });

  it("converte horas para milissegundos", () => {
    expect(durationToMilliseconds("2h")).toBe(7_200_000);
  });

  it("converte dias para milissegundos", () => {
    expect(durationToMilliseconds("1d")).toBe(86_400_000);
  });

  it("rejeita durações inválidas", () => {
    expect(() => durationToMilliseconds("15")).toThrow(
      "Duração inválida."
    );

    expect(() => durationToMilliseconds("abc")).toThrow(
      "Duração inválida."
    );

    expect(() => durationToMilliseconds("15x")).toThrow(
      "Duração inválida."
    );
  });
});
