import type { Tx } from "@usenullish/nullish-db";
import { selectMany, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { assertArrayExactlyOne, assertNonNullish } from "@usenullish/nullish-common";
import { eq } from "drizzle-orm";

type Approval = Records["Chat"]["Approvals"]["Select"];
type UpdateApprovals = Records["Chat"]["Approvals"]["Update"];

export const getApproval = async ({
  tx,
  id,
}: { tx: Tx } & Pick<Approval, "id">): Promise<Approval> => {
  const approvals = await selectMany({
    tx,
    table: DbSchema.Chat.Approvals.ApprovalsSchema,
    schema: RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema,
    where: eq(DbSchema.Chat.Approvals.ApprovalsSchema.id, id),
  });

  assertArrayExactlyOne(approvals);

  const [approval] = approvals;
  return approval;
};

export const updateApproval = async ({
  tx,
  id,
  values,
}: {
  tx: Tx;
  values: UpdateApprovals;
} & Pick<Approval, "id">): Promise<Approval> => {
  const updatedApprovals = await updateMany<Approval, Db["Chat"]["Approvals"]>({
    tx,
    table: DbSchema.Chat.Approvals.ApprovalsSchema,
    values,
    returningSchema: RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema,
    where: eq(DbSchema.Chat.Approvals.ApprovalsSchema.id, id),
  });

  assertArrayExactlyOne(updatedApprovals);

  const [updatedApproval] = updatedApprovals;
  return updatedApproval;
};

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
