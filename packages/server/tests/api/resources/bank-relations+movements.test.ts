import { describe } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { BankMovementsHandlers } from "../../../src/api/resources/_bank-relations+movements";
import {
  createBankRelation,
  createBankStatement,
  randomDedupeHash,
} from "../../../../engine/tests/_test-utils";
import { ResourceTest, testGet, testList } from "./_test-utils";

const movements = DbSchema.Banking.Movements.MovementsSchema;

describe("bank relation movements", () => {
  const context = ResourceTest.init({ resource: BankMovementsHandlers });

  const parent = (): Promise<string> => createBankRelation(context.db, context.organizationId);

  const seed = async (bankRelationId: string): Promise<string> => {
    const { db, organizationId } = context;

    const [row] = await db
      .insert(movements)
      .values({
        organizationId,
        bankRelationId,
        statementId: await createBankStatement(db, { organizationId, bankRelationId }),
        bankReference: crypto.randomUUID(),
        dedupeHash: randomDedupeHash(),
        bookedOn: new Date("2026-01-15"),
        amount: 1000n,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  testList({
    context,
    schema: ApiSchema.BankMovements.GetBankMovementsResponseSchema,
    childPath: (bankRelationId) => `/banking/relations/${bankRelationId}/movements`,
    parent,
    seed,
  });

  testGet({
    context,
    schema: ApiSchema.BankMovements.GetBankMovementResponseSchema,
    rootPath: "/banking/movements",
    resourceKey: "bankMovement",
    parent,
    seed,
  });
});
