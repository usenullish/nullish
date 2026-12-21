import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { ReportsSchema } from "../../reports";

const {
  SalaryDeclarationArgsSchema,
  SalaryDeclarationLineSchema,
  SalaryDeclarationResultSchema,
  SalaryDeclarationTotalsSchema,
} = ReportsSchema.SalaryDeclarationSchema;

export const GetSalaryDeclarationRequestSchema = SalaryDeclarationArgsSchema;

export const GetSalaryDeclarationQuerySchema = GetSalaryDeclarationRequestSchema.extend({
  year: z.coerce.number().pipe(GetSalaryDeclarationRequestSchema.shape.year),
});

const SalaryDeclarationLineResponseSchema = SalaryDeclarationLineSchema.extend({
  employee: SalaryDeclarationLineSchema.shape.employee.extend({ bornOn: DateCodec }),
  startOn: DateCodec,
  endOn: DateCodec,
  base: BigIntCodec,
});

const SalaryDeclarationTotalsResponseSchema = SalaryDeclarationTotalsSchema.extend({
  socialSecurity: BigIntCodec,
  unemploymentInsurance: BigIntCodec,
  unemploymentInsuranceAboveMax: BigIntCodec,
  familyAllowance: BigIntCodec,
});

export const GetSalaryDeclarationResponseSchema = SalaryDeclarationResultSchema.extend({
  lines: z.array(SalaryDeclarationLineResponseSchema),
  totals: SalaryDeclarationTotalsResponseSchema,
});
