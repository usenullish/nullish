import * as z from "zod";
import { NotEmptyStringSchema } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";

const MessageInputSchema = z.strictObject({
  type: z.literal("message"),
  message: NotEmptyStringSchema,
});

export const ChatRequestInputSchema = z.discriminatedUnion("type", [
  MessageInputSchema,
  z.strictObject({
    type: z.literal("approval"),
    approvalId: RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema.shape.id,
    version: RecordsSchema.Chat.ApprovalsSchema.UpdateApprovalsSchema.shape.version,
  }),
]);

export const ChatInputSchema = z.discriminatedUnion("type", [
  MessageInputSchema,
  z.strictObject({
    type: z.literal("approval"),
    toolCalls: z.array(RecordsSchema.Chat.MessagesSchema.ToolCallSchema),
  }),
]);
