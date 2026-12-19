import * as z from "zod";
import { JobsSchema } from "../../jobs";
import { StorageSchema } from "../../storage";
import { RecordsSchema } from "../../records";
import { refineExchangeRate } from "../../db/_refine";
import { PayslipStatus } from "../../db/constants/payslips";
import {
  ISSUE_SALARY_CERTIFICATES_MAX,
  PAY_PAYSLIPS_MAX,
  PDF_PAYSLIPS_MAX,
  PDF_SALARY_CERTIFICATES_MAX,
} from "../constants/payroll";

export const DraftPayslipsResultSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("queued"),
    ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
  }),
  z.strictObject({
    status: z.literal("rejected"),
    exchangeRates: z.array(RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.shape.currency),
  }),
]);

export enum InsuranceAction {
  INSURE = "insure",
  REMOVE = "remove",
}

export const UpdateInsurancesArgsSchema = z.strictObject({
  insurances: z
    .array(
      z.discriminatedUnion("action", [
        z.strictObject({
          action: z.literal(InsuranceAction.INSURE),
          employmentId:
            RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema
              .shape.employmentId,
          organizationContributionRateId:
            RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema
              .shape.id,
        }),
        z.strictObject({
          action: z.literal(InsuranceAction.REMOVE),
          employmentContributionId:
            RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema
              .shape.id,
        }),
      ]),
    )
    .min(1),
});

export const UpdateInsurancesResultSchema = z.strictObject({
  insured: z.array(
    RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
  ),
  removed: z.array(
    RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
  ),
});

export const PayPayslipArgsSchema = z.strictObject({
  currency: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.currency,
  exchangeRate: refineExchangeRate.default(1),
  validOn: z.date().nullable(),
  bankRelationId: RecordsSchema.Core.BankSchema.SelectBankRelationsSchema.shape.id
    .nullish()
    .describe(
      "The bank relation the salary was paid from, one of the organization of the payslip. Without it, the payment is booked on the bank_account system account",
    ),
});

export const PayPayslipsArgsSchema = z.strictObject({
  ...PayPayslipArgsSchema.shape,
  payslipIds: z
    .array(RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id)
    .min(1)
    .max(PAY_PAYSLIPS_MAX)
    .refine((ids) => new Set(ids).size === ids.length, { message: "Payslip ids must be unique" }),
});

export const CarryOverPayslipsArgsSchema = z.strictObject({
  ...PayPayslipsArgsSchema.pick({ payslipIds: true }).shape,
  status: z
    .enum([PayslipStatus.ISSUED, PayslipStatus.PAID])
    .describe("paid for payslips already paid, issued for payslips still to pay"),
});

export const IssueSalaryCertificatesArgsSchema = z.strictObject({
  year: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema.shape.year,
  employeeIds: z
    .array(
      RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema.shape
        .employeeId,
    )
    .min(1)
    .max(ISSUE_SALARY_CERTIFICATES_MAX)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Employee ids must be unique",
    }),
});

export const GeneratePdfSalaryCertificatesArgsSchema = z.strictObject({
  ...JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesPayloadSchema.pick({
    year: true,
    contactId: true,
    language: true,
    output: true,
  }).shape,
  employeeIds:
    JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesPayloadSchema.shape.employeeIds
      .max(PDF_SALARY_CERTIFICATES_MAX)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Employee ids must be unique",
      }),
});

export const PdfSalaryCertificatesStreamArgsSchema = z.strictObject({
  ...JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesResultSchema.shape,
  output: JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesPayloadSchema.shape.output,
});

export const PdfSalaryCertificatesStreamResultSchema = z.strictObject({
  ...StorageSchema.StorageGetResultSchema.shape,
});

export const GeneratePdfPayslipsArgsSchema = z.strictObject({
  ...JobsSchema.PdfPayslipsSchema.PdfPayslipsPayloadSchema.pick({
    template: true,
    output: true,
  }).shape,
  payslipIds: JobsSchema.PdfPayslipsSchema.PdfPayslipsPayloadSchema.shape.payslipIds
    .max(PDF_PAYSLIPS_MAX)
    .refine((ids) => new Set(ids).size === ids.length, { message: "Payslip ids must be unique" }),
});

export const PdfPayslipsStreamArgsSchema = z.strictObject({
  ...JobsSchema.PdfPayslipsSchema.PdfPayslipsResultSchema.shape,
  output: JobsSchema.PdfPayslipsSchema.PdfPayslipsPayloadSchema.shape.output,
});

export const PdfPayslipsStreamResultSchema = z.strictObject({
  ...StorageSchema.StorageGetResultSchema.shape,
});
