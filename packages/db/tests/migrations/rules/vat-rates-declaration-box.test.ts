import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { VatDeclarationBox, VatType } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createClient,
  createDraftInvoice,
  createOrganization,
  createVatRate,
  resetDb,
  seedUsers,
  vatRates,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const CHECK = "vat_rates_declaration_box";
const TEMPLATES_CHECK = "vat_rates_templates_declaration_box";

const OTHER_TYPES = Object.values(VatType).filter((type) => type !== VatType.NON_TAXABLE_TURNOVER);

const declarationBoxOf = async (vatRateId: string): Promise<Nullable<string>> => {
  const [row] = await db
    .select({ declarationBox: vatRates.declarationBox })
    .from(vatRates)
    .where(eq(vatRates.id, vatRateId));

  assertNonNullish(row);
  return row.declarationBox;
};

describe("vat_rates_declaration_box", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  test.each(Object.values(VatDeclarationBox))(
    "accepts a non-taxable turnover with the declaration box %s",
    async (declarationBox) => {
      const vatRateId = await createVatRate(db, organizationId, { declarationBox });

      expect(await declarationBoxOf(vatRateId)).toBe(declarationBox);
    },
  );

  test("rejects a non-taxable turnover without a declaration box", async () => {
    const error = await createVatRate(db, organizationId, { declarationBox: null }).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain(CHECK);
  });

  test.each(OTHER_TYPES)("rejects a %s with a declaration box", async (type) => {
    const error = await createVatRate(db, organizationId, {
      type,
      netRate: type === VatType.NET_RATE_TAX ? 6.2 : undefined,
      declarationBox: VatDeclarationBox.BOX_220,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(CHECK);
  });

  test("accepts changing the declaration box once an invoice uses the rate", async () => {
    const vatRateId = await createVatRate(db, organizationId, {
      declarationBox: VatDeclarationBox.BOX_220,
    });
    const clientId = await createClient(db, organizationId);
    await createDraftInvoice(db, organizationId, clientId, { vatRateId });

    await db
      .update(vatRates)
      .set({ declarationBox: VatDeclarationBox.BOX_221 })
      .where(eq(vatRates.id, vatRateId));

    expect(await declarationBoxOf(vatRateId)).toBe(VatDeclarationBox.BOX_221);
  });

  test("rejects a non-taxable turnover template without a declaration box", async () => {
    const error = await db
      .execute(
        sql`INSERT INTO templates.vat_rates (code, type, rate, start_on) VALUES ('TEST_BOX', 'non_taxable_turnover', 0, '2030-01-01')`,
      )
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(TEMPLATES_CHECK);
  });

  test("rejects a template of another type with a declaration box", async () => {
    const error = await db
      .execute(
        sql`INSERT INTO templates.vat_rates (code, type, rate, declaration_box, start_on) VALUES ('TEST_BOX', 'non_consideration', 0, '220', '2030-01-01')`,
      )
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(TEMPLATES_CHECK);
  });

  test("seeds the declaration box of the templates", async () => {
    const rows = await db.execute<{ code: string; declaration_box: Nullable<string> }>(
      sql`SELECT code, declaration_box FROM templates.vat_rates WHERE declaration_box IS NOT NULL ORDER BY code`,
    );

    expect([...rows]).toEqual([
      { code: "CEX", declaration_box: VatDeclarationBox.BOX_220 },
      { code: "ULA", declaration_box: VatDeclarationBox.BOX_221 },
    ]);
  });
});
