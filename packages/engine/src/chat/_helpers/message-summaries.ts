import type { SelectManyFilterArgs, Tx } from "@usenullish/nullish-db";
import { isNullish, type Option } from "@usenullish/nullish-common";
import { DbSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { and, eq, isNull, or } from "drizzle-orm";

type MessageSummary = Composites["MessageSummaries"]["Select"];
type FilterMessageSummaries = Composites["MessageSummaries"]["Filter"];

export const listMessageSummaries = async ({
  tx,
  conversationId,
  filters,
  orderBy,
  pagination: { limit, offset },
}: {
  tx: Tx;
  conversationId: Records["Chat"]["Messages"]["Select"]["conversationId"];
  filters: Option<FilterMessageSummaries>;
} & Required<SelectManyFilterArgs>): Promise<MessageSummary[]> => {
  const messages = DbSchema.Chat.Messages.MessagesSchema;
  const approvals = DbSchema.Chat.Approvals.ApprovalsSchema;

  const approvalStatus = filters?.approvalStatus;

  const rows = await tx
    .select({ message: messages, approval: approvals })
    .from(messages)
    .leftJoin(approvals, eq(approvals.messageId, messages.id))
    .where(
      and(
        eq(messages.conversationId, conversationId),
        isNullish(approvalStatus)
          ? undefined
          : or(isNull(approvals.id), eq(approvals.status, approvalStatus)),
      ),
    )
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);

  return rows.map((row) =>
    CompositesSchema.MessageSummariesSchema.SelectMessageSummariesSchema.parse(row),
  );
};
