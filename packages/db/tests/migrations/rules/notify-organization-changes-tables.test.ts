import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";

const client = new BunSQL(envDbUrl());

describe("core.notify_organization_changes on each table", () => {
  afterAll(async () => {
    await client.close();
  });

  test.each([
    "billing.clients",
    "billing.contacts",
    "billing.invoices",
    "billing.lines",
    "banking.movements",
    "ledger.journal_entries",
  ])("notifies every change of %s", async (table) => {
    const triggers = await client`
      SELECT
        pg_get_triggerdef(oid) AS definition
      FROM
        pg_trigger
      WHERE
        tgrelid = ${table}::regclass
        AND tgname = 'notify_organization_changes'
    `;

    expect(triggers).toHaveLength(1);

    const [{ definition }] = triggers;

    expect(definition).toContain("AFTER INSERT OR DELETE OR UPDATE ON");
    expect(definition).toContain("FOR EACH ROW");
    expect(definition).toContain("core.notify_organization_changes()");
  });
});
