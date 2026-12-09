import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { ServicesSchema } from "../../services";
import { ImportStatementsRequestSchema } from "./bank-relations+statements+import";

const { PreviewNewStatementSchema, PreviewAlreadyImportedStatementSchema } =
  ServicesSchema.BankingSchema;

export const PreviewStatementsRequestSchema = ImportStatementsRequestSchema;

const statementCodecs = {
  startOn: DateCodec,
  endOn: DateCodec,
  openingBalance: BigIntCodec,
  closingBalance: BigIntCodec.describe(
    "The balance once the statement is imported, in the smallest unit of the currency.",
  ),
};

const NewStatementSchema = PreviewNewStatementSchema.extend({
  ...statementCodecs,
  movements: PreviewNewStatementSchema.shape.movements.extend({
    amounts: PreviewNewStatementSchema.shape.movements.shape.amounts.extend({
      received: BigIntCodec.describe("The total of the new movements bringing money in."),
      paid: BigIntCodec.describe("The total of the new movements taking money out, positive."),
    }),
    firstBookedOn: DateCodec.nullable().describe("The booking date of the earliest new movement."),
  }),
});

const AlreadyImportedStatementSchema =
  PreviewAlreadyImportedStatementSchema.extend(statementCodecs);

export const PreviewStatementSchema = z.discriminatedUnion("type", [
  NewStatementSchema,
  AlreadyImportedStatementSchema,
]);

export const PreviewStatementsResponseSchema = z.strictObject({
  statements: z.array(PreviewStatementSchema),
});
