import * as pg from "drizzle-orm/pg-core";
import { ChatSchema } from "./_schema";
import { primaryKey } from "../_common";
import { auditFields } from "../_audit";
import { ConversationsSchema } from "./conversations";
import { messageIdCascadeReference, MessagesSchema } from "./messages";
import { chatApprovalsPolicies } from "../_policies";
import { ApprovalStatus } from "../../constants/chat";

export const approvalStatus = ChatSchema.enum("approval_status", ApprovalStatus);

export const ApprovalsSchema = ChatSchema.table(
  "approvals",
  {
    id: primaryKey(),
    messageId: messageIdCascadeReference(),
    status: approvalStatus().notNull().default(ApprovalStatus.PENDING),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("approvals_message_uidx").on(table.messageId),
    ...chatApprovalsPolicies({
      messageId: table.messageId,
      messagesTable: MessagesSchema,
      conversationsTable: ConversationsSchema,
    }),
  ],
);
