import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DECLARATION_YEAR_KEY } from "~/context/constants/declaration.constants";

export const findDeclarationYear = (request: Request): number => {
  const { success, data } = ApiSchema.SalaryDeclaration.GetSalaryDeclarationQuerySchema.safeParse({
    year: new URL(request.url).searchParams.get(DECLARATION_YEAR_KEY) ?? undefined,
  });

  return success ? data.year : new Date().getFullYear();
};
