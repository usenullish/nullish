import type { Tx } from "@usenullish/nullish-db";
import { assertArrayAtLeastOne } from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { countUnreconciledMovements } from "./movements";
import { listLatestClosingBalances } from "./statements";

type BankRelation = Records["Core"]["BankRelations"]["Select"];
type BankRelationSummary = Composites["BankRelationSummaries"]["Select"];

export const loadBankRelationSummaries = async ({
  tx,
  bankRelations,
}: {
  tx: Tx;
  bankRelations: [BankRelation, ...BankRelation[]];
}): Promise<BankRelationSummary[]> => {
  const bankRelationIds = bankRelations.map(({ id }) => id);

  assertArrayAtLeastOne(bankRelationIds);

  const unreconciled = await countUnreconciledMovements({ tx, bankRelationIds });
  const balances = await listLatestClosingBalances({ tx, bankRelationIds });

  return bankRelations.map((bankRelation) =>
    CompositesSchema.BankRelationSummariesSchema.SelectBankRelationSummariesSchema.parse({
      bankRelation,
      movements: { unreconciled: unreconciled.get(bankRelation.id) ?? 0 },
      balance: balances.get(bankRelation.id) ?? null,
    }),
  );
};
