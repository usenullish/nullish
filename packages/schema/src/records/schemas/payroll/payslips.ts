import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import {
  PayslipIndividualContributionsSchema,
  PayslipLinesSchema,
  PayslipOrganizationContributionsSchema,
  PayslipStatutoryAdminCostsSchema,
  PayslipStatutoryContributionsSchema,
  PayslipsSchema,
} from "../../../db/schemas/payroll/payslips";
import {
  ContributionAmountMethod,
  PayslipAdminContributionPayer,
  PayslipContributionPayer,
  PayslipStatus,
} from "../../../db";
import { refineCurrencyValue, refineExchangeRate } from "../../../db/_refine";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

// Drizzle does not correctly infer the enum
const refinePayslips = {
  status: z.enum(PayslipStatus),
  exchangeRate: refineExchangeRate,
};

export const SelectPayslipsSchema = createSelectSchema(PayslipsSchema, refinePayslips);

export const InsertPayslipsSchema = createInsertSchema(PayslipsSchema, {
  ...refinePayslips,
  exchangeRate: refineExchangeRate.optional(),
}).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  status: true,
});

export const UpdatePayslipsSchema = createUpdateSchema(PayslipsSchema, refinePayslips)
  .omit({ ...ORGANIZATION_ID_OMIT_FIELD, ...UPDATE_OMIT_FIELDS })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

const refinePayslipLinesAmounts = {
  unitPrice: refineCurrencyValue,
  amount: refineCurrencyValue,
};

export const SelectPayslipLinesSchema = createSelectSchema(
  PayslipLinesSchema,
  refinePayslipLinesAmounts,
);

export const InsertPayslipLinesSchema = createInsertSchema(
  PayslipLinesSchema,
  refinePayslipLinesAmounts,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  payslipId: true,
  amount: true,
});

const refinePayslipContributions = {
  payer: z.enum(PayslipContributionPayer),
  base: refineCurrencyValue,
  amount: refineCurrencyValue,
};

const UPDATE_PAYSLIP_CONTRIBUTIONS_OMIT_FIELDS = {
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...UPDATE_OMIT_FIELDS,
  payslipId: true,
  payer: true,
  amount: true,
} as const;

export const SelectPayslipStatutoryContributionsSchema = createSelectSchema(
  PayslipStatutoryContributionsSchema,
  refinePayslipContributions,
);

export const InsertPayslipStatutoryContributionsSchema = createInsertSchema(
  PayslipStatutoryContributionsSchema,
  refinePayslipContributions,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  amount: true,
});

export const UpdatePayslipStatutoryContributionsSchema = createUpdateSchema(
  PayslipStatutoryContributionsSchema,
  refinePayslipContributions,
)
  .omit({ ...UPDATE_PAYSLIP_CONTRIBUTIONS_OMIT_FIELDS, statutoryContributionRateId: true })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

export const SelectPayslipOrganizationContributionsSchema = createSelectSchema(
  PayslipOrganizationContributionsSchema,
  refinePayslipContributions,
);

export const InsertPayslipOrganizationContributionsSchema = createInsertSchema(
  PayslipOrganizationContributionsSchema,
  refinePayslipContributions,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  amount: true,
});

export const UpdatePayslipOrganizationContributionsSchema = createUpdateSchema(
  PayslipOrganizationContributionsSchema,
  refinePayslipContributions,
)
  .omit({ ...UPDATE_PAYSLIP_CONTRIBUTIONS_OMIT_FIELDS, organizationContributionRateId: true })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

const refinePayslipStatutoryAdminCosts = {
  payer: z.enum(PayslipAdminContributionPayer),
  base: refineCurrencyValue,
  amount: refineCurrencyValue,
};

export const SelectPayslipStatutoryAdminCostsSchema = createSelectSchema(
  PayslipStatutoryAdminCostsSchema,
  refinePayslipStatutoryAdminCosts,
);

export const InsertPayslipStatutoryAdminCostsSchema = createInsertSchema(
  PayslipStatutoryAdminCostsSchema,
  refinePayslipStatutoryAdminCosts,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  amount: true,
});

export const UpdatePayslipStatutoryAdminCostsSchema = createUpdateSchema(
  PayslipStatutoryAdminCostsSchema,
  refinePayslipStatutoryAdminCosts,
)
  .omit({ ...UPDATE_PAYSLIP_CONTRIBUTIONS_OMIT_FIELDS, statutoryAdminCostRateId: true })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

const refinePayslipIndividualContributions = {
  payer: z.enum(PayslipContributionPayer),
  amountMethod: z.enum(ContributionAmountMethod),
  amount: refineCurrencyValue,
};

export const SelectPayslipIndividualContributionsSchema = createSelectSchema(
  PayslipIndividualContributionsSchema,
  refinePayslipIndividualContributions,
);

export const InsertPayslipIndividualContributionsSchema = createInsertSchema(
  PayslipIndividualContributionsSchema,
  { ...refinePayslipIndividualContributions, amount: refineCurrencyValue.optional() },
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});

export const UpdatePayslipIndividualContributionsSchema = createUpdateSchema(
  PayslipIndividualContributionsSchema,
  refinePayslipIndividualContributions,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    payslipId: true,
    individualContributionAmountId: true,
    payer: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
