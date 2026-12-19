import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { ReportsSchema } from "../../reports";

const {
  InsuranceDeclarationArgsSchema,
  InsuranceDeclarationLineSchema,
  InsuranceDeclarationResultSchema,
  InsuranceDeclarationTotalSchema,
} = ReportsSchema.InsuranceDeclarationSchema;

export const GetInsuranceDeclarationRequestSchema = InsuranceDeclarationArgsSchema;

export const GetInsuranceDeclarationQuerySchema = GetInsuranceDeclarationRequestSchema.extend({
  year: z.coerce.number().pipe(GetInsuranceDeclarationRequestSchema.shape.year),
});

const InsuranceDeclarationLineResponseSchema = InsuranceDeclarationLineSchema.extend({
  employee: InsuranceDeclarationLineSchema.shape.employee.extend({ bornOn: DateCodec }),
  startOn: DateCodec,
  endOn: DateCodec,
  base: BigIntCodec,
});

const InsuranceDeclarationTotalResponseSchema = InsuranceDeclarationTotalSchema.extend({
  base: BigIntCodec,
});

export const GetInsuranceDeclarationResponseSchema = InsuranceDeclarationResultSchema.extend({
  lines: z.array(InsuranceDeclarationLineResponseSchema),
  totals: z.array(InsuranceDeclarationTotalResponseSchema),
});
