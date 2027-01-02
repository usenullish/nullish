import * as z from "zod";
import { RecordsSchema } from "../../records";

const { SelectApprovalsSchema } = RecordsSchema.Chat.ApprovalsSchema;

export const SelectMessageSummariesSchema = z.strictObject({
  message: RecordsSchema.Chat.MessagesSchema.SelectMessagesSchema,
  approval: SelectApprovalsSchema.nullable(),
});

export const FilterMessageSummariesSchema = z.strictObject({
  approvalStatus: SelectApprovalsSchema.shape.status.optional(),
});
