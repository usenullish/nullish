import * as z from "zod";
import { RecordsSchema } from "../../records";

const { SelectEmploymentAggregatesSchema } = RecordsSchema.Payroll.EmploymentAggregatesSchema;

export const SalaryDeclarationArgsSchema = z.strictObject({
  year: SelectEmploymentAggregatesSchema.shape.year,
});

export const SalaryDeclarationEmployeeSchema =
  RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema.pick({
    id: true,
    socialInsuranceNumber: true,
    lastName: true,
    firstName: true,
    bornOn: true,
  });

/**
 * An employment of an employee in the year. Two lines for an employee who retires during the year
 * and keeps working.
 */
export const SalaryDeclarationLineSchema = z.strictObject({
  employmentId: SelectEmploymentAggregatesSchema.shape.employmentId,
  employee: SalaryDeclarationEmployeeSchema,
  startOn: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn,
  endOn: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn,
  afterRetirement: SelectEmploymentAggregatesSchema.shape.afterRetirement,
  // AHV/IV/EO: Beitragspflichtiger Lohn
  base: SelectEmploymentAggregatesSchema.shape.base,
});

export const SalaryDeclarationSortFieldSchema = SalaryDeclarationEmployeeSchema.omit({ id: true })
  .extend({ base: SalaryDeclarationLineSchema.shape.base })
  .keyof();

export const SalaryDeclarationTotalsSchema = z.strictObject({
  // AHV/IV/EO
  socialSecurity: SelectEmploymentAggregatesSchema.shape.base,
  // ALV1: up to the yearly maximum salary
  unemploymentInsurance: SelectEmploymentAggregatesSchema.shape.base,
  // ALV2: above the yearly maximum salary
  unemploymentInsuranceAboveMax: SelectEmploymentAggregatesSchema.shape.base,
  // FAK
  familyAllowance: SelectEmploymentAggregatesSchema.shape.base,
});

/**
 * The figures of the Lohndeklaration, the yearly declaration of the salaries to the AHV.
 * @see SVA Zürich, Lohndeklaration 2026
 */
export const SalaryDeclarationResultSchema = z.strictObject({
  lines: z.array(SalaryDeclarationLineSchema),
  totals: SalaryDeclarationTotalsSchema,
});
