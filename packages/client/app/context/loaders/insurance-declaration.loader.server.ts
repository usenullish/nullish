import type { LoaderFunctionArgs } from "react-router";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationsServer } from "~/context/server/organizations.server";
import {
  DEFAULT_DECLARATION_INSURANCE,
  INSURANCE_DECLARATION_INSURANCE_KEY,
} from "~/context/constants/insurance-declaration.constants";
import { findDeclarationYear } from "~/context/loaders/_declaration.loader.server";

type DeclarationInsurance =
  Api["InsuranceDeclaration"]["Client"]["GetInsuranceDeclarationQuery"]["insurance"];

const findInsurance = (request: Request): DeclarationInsurance => {
  const { success, data } =
    ApiSchema.InsuranceDeclaration.GetInsuranceDeclarationQuerySchema.shape.insurance.safeParse(
      new URL(request.url).searchParams.get(INSURANCE_DECLARATION_INSURANCE_KEY),
    );

  return success ? data : DEFAULT_DECLARATION_INSURANCE;
};

export const loadInsuranceDeclarationData = async (args: LoaderFunctionArgs) => {
  const year = findDeclarationYear(args.request);

  const declaration = await OrganizationsServer.create().listReportsInsuranceDeclaration({
    args,
    query: { year, insurance: findInsurance(args.request) },
  });

  return { year, declaration };
};
