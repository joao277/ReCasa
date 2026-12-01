import { describe, expect, it } from "vitest";
import { paginationQuerySchema } from "../../src/schemas/pagination.schema.js";
import { createPaginatedResult, getPaginationParams } from "../../src/utils/pagination.js";

describe("Paginação", () => {
  describe("paginationQuerySchema", () => {
    it("utiliza valores padrão quando não há parâmetros", () => {
      const result = paginationQuerySchema.parse({});

      expect(result).toEqual({
        page: 1,
        limit: 10,
      });
    });

    it("converte parâmetros recebidos como strings", () => {
      const result = paginationQuerySchema.parse({
        page: "2",
        limit: "20",
      });

      expect(result).toEqual({
        page: 2,
        limit: 20,
      });
    });

    it("rejeita página menor que 1", () => {
      expect(
        paginationQuerySchema.safeParse({
          page: "0",
        }).success
      ).toBe(false);
    });

    it("rejeita limite maior que 50", () => {
      expect(
        paginationQuerySchema.safeParse({
          limit: "51",
        }).success
      ).toBe(false);
    });
  });

  describe("getPaginationParams", () => {
    it("calcula skip e take corretamente", () => {
      expect(getPaginationParams(1, 10)).toEqual({
        skip: 0,
        take: 10,
      });

      expect(getPaginationParams(3, 10)).toEqual({
        skip: 20,
        take: 10,
      });
    });
  });

  describe("createPaginatedResult", () => {
    it("monta o resultado paginado", () => {
      const result = createPaginatedResult(
        ["produto 1", "produto 2"],
        25,
        2,
        10
      );

      expect(result).toEqual({
        items: ["produto 1", "produto 2"],
        pagination: {
          page: 2,
          limit: 10,
          totalItems: 25,
          totalPages: 3,
        },
      });
    });

    it("retorna zero páginas quando não existem registros", () => {
      const result = createPaginatedResult(
        [],
        0,
        1,
        10
      );

      expect(result.pagination.totalPages).toBe(0);
    });
  });
});