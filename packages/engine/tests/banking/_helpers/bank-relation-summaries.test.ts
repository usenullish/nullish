import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { loadBankRelationSummaries } from "../../../src/banking/_helpers/bank-relation-summaries";
import { getBankRelation } from "../../../src/core/_helpers/bank-relations";
import {
  createBankRelation,
  createBankStatement,
  createOrganization,
  dedupeHashOf,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const movements = DbSchema.Banking.Movements.MovementsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("banking/_helpers/bank-relation-summaries", () => {
  let usedId: string;
  let unusedId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);
    usedId = await createBankRelation(db, organizationId);
    unusedId = await createBankRelation(db, organizationId, { iban: "CH5604835012345678009" });

    const statementId = await createBankStatement(db, {
      organizationId,
      bankRelationId: usedId,
      endOn: new Date("2026-01-31"),
      closingBalance: 250000n,
    });

    await db.insert(movements).values(
      ["REF-1", "REF-2"].map((bankReference) => ({
        organizationId,
        bankRelationId: usedId,
        statementId,
        bankReference,
        dedupeHash: dedupeHashOf(bankReference),
        bookedOn: new Date("2026-01-15"),
        amount: 1000n,
        currency: "CHF",
      })),
    );
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("loadBankRelationSummaries", () => {
    test("returns the movements to reconcile and the balance of the bank relation", async () => {
      const summaries = await db.transaction(async (tx) =>
        loadBankRelationSummaries({
          tx,
          bankRelations: [await getBankRelation({ tx, id: usedId })],
        }),
      );

      expect(summaries).toEqual([
        {
          bankRelation: expect.objectContaining({ id: usedId }),
          movements: { unreconciled: 2 },
          balance: { amount: 250000n, on: new Date("2026-01-31") },
        },
      ]);
    });

    test("returns no movement and no balance for an unused bank relation", async () => {
      const summaries = await db.transaction(async (tx) =>
        loadBankRelationSummaries({
          tx,
          bankRelations: [await getBankRelation({ tx, id: unusedId })],
        }),
      );

      expect(summaries).toEqual([
        {
          bankRelation: expect.objectContaining({ id: unusedId }),
          movements: { unreconciled: 0 },
          balance: null,
        },
      ]);
    });

    test("keeps the order of the bank relations", async () => {
      const summaries = await db.transaction(async (tx) =>
        loadBankRelationSummaries({
          tx,
          bankRelations: [
            await getBankRelation({ tx, id: unusedId }),
            await getBankRelation({ tx, id: usedId }),
          ],
        }),
      );

      expect(summaries.map(({ bankRelation: { id } }) => id)).toEqual([unusedId, usedId]);
    });
  });
});
