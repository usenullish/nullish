import * as z from "zod";
import { OrganizationContribution } from "../../db/constants/contributions";
import { WageTypeContribution } from "../../db/constants/wage-types";
import { RecordsSchema } from "../../records";
import { SalaryDeclarationEmployeeSchema, SalaryDeclarationLineSchema } from "./salary-declaration";

const { SelectEmploymentAggregatesSchema } = RecordsSchema.Payroll.EmploymentAggregatesSchema;
const { SelectOrganizationContributionRatesSchema } = RecordsSchema.Payroll.ContributionRatesSchema;

export const DeclarationInsurance = {
  ACCIDENT_INSURANCE: WageTypeContribution.ACCIDENT_INSURANCE, // UVG: BU and NBU
  SUPPLEMENTARY_ACCIDENT_INSURANCE: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE, // UVGZ
  SICKNESS_INSURANCE: OrganizationContribution.SICKNESS_INSURANCE, // KTG
} as const;

export const InsuranceDeclarationArgsSchema = z.strictObject({
  year: SelectEmploymentAggregatesSchema.shape.year,
  insurance: z.enum(DeclarationInsurance),
});

export const InsuranceDeclarationLineSchema = z.strictObject({
  employmentId: SelectEmploymentAggregatesSchema.shape.employmentId,
  employee: SalaryDeclarationEmployeeSchema,
  startOn: SalaryDeclarationLineSchema.shape.startOn,
  endOn: SalaryDeclarationLineSchema.shape.endOn,
  contribution: SelectOrganizationContributionRatesSchema.shape.contribution,
  code: SelectEmploymentAggregatesSchema.shape.code,
  base: SelectEmploymentAggregatesSchema.shape.base,
});

export const InsuranceDeclarationTotalSchema = z.strictObject({
  contribution: InsuranceDeclarationLineSchema.shape.contribution,
  code: InsuranceDeclarationLineSchema.shape.code,
  legalSex: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema.shape.legalSex,
  employeesCount: z.number().int().nonnegative(),
  base: InsuranceDeclarationLineSchema.shape.base,
});

export const InsuranceDeclarationResultSchema = z.strictObject({
  lines: z.array(InsuranceDeclarationLineSchema),
  totals: z.array(InsuranceDeclarationTotalSchema),
});
