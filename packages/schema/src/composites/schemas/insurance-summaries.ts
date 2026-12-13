import * as z from "zod";
import { RecordsSchema } from "../../records";

export const SelectInsuranceSummariesSchema = z.strictObject({
  employment: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
  employee: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
  contributions: z.array(
    RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
  ),
  amounts: z.array(
    RecordsSchema.Payroll.IndividualContributionAmountsSchema
      .SelectIndividualContributionAmountsSchema,
  ),
});

export const FilterInsuranceSummariesSchema =
  RecordsSchema.Payroll.EmployeesSchema.FilterEmployeesSchema.extend({
    validOn:
      RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn.optional(),
    insuredIn:
      RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema.shape.contribution.optional(),
    notInsuredIn:
      RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema.shape.contribution.optional(),
  });
