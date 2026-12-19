import { DeclarationInsurance } from "@usenullish/nullish-schema/reports";
import type { Api } from "@usenullish/nullish-schema/server";

export const INSURANCE_DECLARATION_INSURANCE_KEY: keyof Api["InsuranceDeclaration"]["Client"]["GetInsuranceDeclarationQuery"] =
  "insurance";

export const DEFAULT_DECLARATION_INSURANCE = DeclarationInsurance.ACCIDENT_INSURANCE;
