import type { Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { assertNonNullish } from "@usenullish/nullish-common";

type Approval = Records["Chat"]["Approvals"]["Select"];

export const insertApproval = async ({
  tx,
  messageId,
}: {
  tx: Tx;
  messageId: Approval["messageId"];
}): Promise<Approval> => {
  const [row] = await tx
    .insert(DbSchema.Chat.Approvals.ApprovalsSchema)
    .values({ messageId })
    .returning();

  assertNonNullish(row);

  return RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema.parse(row);
};
