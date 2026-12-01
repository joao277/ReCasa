
import { z } from "zod";

export const moneySchema = z
  .number({
    error: "O preço deve ser um número.",
  })
  .finite("O preço deve ser um número válido.")
  .positive("O preço deve ser maior que zero.")
  .max(
    99_999_999.99,
    "O preço ultrapassa o limite permitido.",
  )
  .refine(
    (value) => Number(value.toFixed(2)) === value,
    "O preço deve possuir no máximo duas casas decimais.",
  );
