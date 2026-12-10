import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { IndividualContributionAmountsSchema } from "../../../db/schemas/payroll/individual-contribution-amounts";
import { refineCurrencyValue } from "../../../db/_refine";
import { ContributionPayer, ContributionPeriodicity, IndividualContribution } from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import { FilterEmploymentsSchema } from "./employments";

// Drizzle does not correctly infer the enum
const refineIndividualContributionAmounts = {
  contribution: z.enum(IndividualContribution),
  payer: z.enum(ContributionPayer),
  periodicity: z.enum(ContributionPeriodicity),
  amount: refineCurrencyValue,
};

export const SelectIndividualContributionAmountsSchema = createSelectSchema(
  IndividualContributionAmountsSchema,
  refineIndividualContributionAmounts,
);

export const FilterIndividualContributionAmountsSchema = FilterEmploymentsSchema;

export const InsertIndividualContributionAmountsSchema = createInsertSchema(
  IndividualContributionAmountsSchema,
  refineIndividualContributionAmounts,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employmentId: true,
});

export const UpdateIndividualContributionAmountsSchema = createUpdateSchema(
  IndividualContributionAmountsSchema,
  {
    contribution: refineIndividualContributionAmounts.contribution.optional(),
    payer: refineIndividualContributionAmounts.payer.optional(),
    periodicity: refineIndividualContributionAmounts.periodicity.optional(),
    amount: refineIndividualContributionAmounts.amount.optional(),
  },
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employmentId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
