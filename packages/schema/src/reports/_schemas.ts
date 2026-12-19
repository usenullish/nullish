import * as LedgerSchema from "./schemas/ledger";
import * as VatSchema from "./schemas/vat";
import * as InsuranceDeclarationSchema from "./schemas/insurance-declaration";
import * as MeteringSchema from "./schemas/metering";
import * as OnboardingSchema from "./schemas/onboarding";
import * as SalaryDeclarationSchema from "./schemas/salary-declaration";

const ReportsSchema = {
  LedgerSchema,
  VatSchema,
  MeteringSchema,
  OnboardingSchema,
  SalaryDeclarationSchema,
  InsuranceDeclarationSchema,
};

export { ReportsSchema };
