import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { LegalForm } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { causeMessage } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("wage_types templates", () => {
  afterAll(async () => {
    await client.close();
  });

  test.each(Object.values(LegalForm))(
    "links every wage type to an account of the %s chart of accounts",
    async (legalForm) => {
      const rows = await db.execute<{ code: string }>(
        sql`SELECT w.code FROM templates.wage_types w WHERE NOT EXISTS (
          SELECT 1 FROM templates.wage_type_ledger_accounts tl
          JOIN templates.ledger_accounts l ON l.id = tl.ledger_account_id
          WHERE tl.wage_type_id = w.id AND l.legal_form = ${legalForm}::core.legal_form
        )`,
      );

      expect([...rows]).toEqual([]);
    },
  );

  test("rejects deleting an account of a chart linked to a wage type", async () => {
    const error = await db
      .execute(
        sql`DELETE FROM templates.ledger_accounts WHERE id IN (SELECT ledger_account_id FROM templates.wage_type_ledger_accounts)`,
      )
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("wage_type_ledger_accounts");
  });
});
