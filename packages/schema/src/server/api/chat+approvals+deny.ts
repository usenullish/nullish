import * as z from "zod";
import { RecordsSchema } from "../../records";
import { withAuditFieldsCodecs } from "./_audit";

export const DenyApprovalRequestSchema = z.strictObject({
  version: RecordsSchema.Chat.ApprovalsSchema.UpdateApprovalsSchema.shape.version,
});

export const DenyApprovalResponseSchema = z.strictObject({
  approval: withAuditFieldsCodecs(RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema),
});
