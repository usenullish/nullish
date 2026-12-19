import * as LedgerSchema from "./schemas/ledger";
import * as VatSchema from "./schemas/vat";
import * as MeteringSchema from "./schemas/metering";
import * as OnboardingSchema from "./schemas/onboarding";
import * as SalaryDeclarationSchema from "./schemas/salary-declaration";

const ReportsSchema = {
  LedgerSchema,
  VatSchema,
  MeteringSchema,
  OnboardingSchema,
  SalaryDeclarationSchema,
};

export { ReportsSchema };
