import type { LoaderFunctionArgs } from "react-router";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationsServer } from "~/context/server/organizations.server";
import { SALARY_DECLARATION_YEAR_KEY } from "~/context/constants/salary-declaration.constants";

// The year requested in the URL, otherwise the current one
const findYear = (request: Request): number => {
  const { success, data } = ApiSchema.SalaryDeclaration.GetSalaryDeclarationQuerySchema.safeParse({
    year: new URL(request.url).searchParams.get(SALARY_DECLARATION_YEAR_KEY) ?? undefined,
  });

  return success ? data.year : new Date().getFullYear();
};

export const loadSalaryDeclarationData = async (args: LoaderFunctionArgs) => {
  const year = findYear(args.request);

  const declaration = await OrganizationsServer.create().listReportsSalaryDeclaration({
    args,
    query: { year },
  });

  return { year, declaration };
};
