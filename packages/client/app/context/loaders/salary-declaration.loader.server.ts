import type { LoaderFunctionArgs } from "react-router";
import { OrganizationsServer } from "~/context/server/organizations.server";
import { findDeclarationYear } from "~/context/loaders/_declaration.loader.server";

export const loadSalaryDeclarationData = async (args: LoaderFunctionArgs) => {
  const year = findDeclarationYear(args.request);

  const declaration = await OrganizationsServer.create().listReportsSalaryDeclaration({
    args,
    query: { year },
  });

  return { year, declaration };
};
