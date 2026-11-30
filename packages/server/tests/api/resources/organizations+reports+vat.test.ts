import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, VatPaymentMethod, VatRemunerationMethod } from "@usenullish/nullish-schema/db";
import { OrganizationsReportsVat } from "../../../src/api/resources/_organizations+reports+vat";
import { createVatSettings } from "../../../../engine/tests/_test-utils";
import { createPeriod, ResourceTest, type TestUser } from "./_test-utils";

const vatPeriods = DbSchema.Core.Vat.VatPeriodsSchema;

describe("organization VAT declaration report", () => {
  const context = ResourceTest.init({ resource: OrganizationsReportsVat });

  const seed = async (): Promise<string> => {
    const { db, organizationId } = context;

    await createPeriod({ db, organizationId });
    await createVatSettings(db, {
      organizationId,
      remunerationMethod: VatRemunerationMethod.AGREED,
      paymentMethod: VatPaymentMethod.NET_RATE,
    });

    const [row] = await db
      .select()
      .from(vatPeriods)
      .where(eq(vatPeriods.organizationId, organizationId));
    assertNonNullish(row);
    return row.id;
  };

  const generate = ({
    organizationId = context.organizationId,
    vatPeriodId,
    user,
  }: {
    organizationId?: string;
    vatPeriodId: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/organizations/${organizationId}/accounting/reports/vat/declaration`,
      method: "POST",
      user,
      body: { vatPeriodId },
    });

  test("answers 401 without a session", async () => {
    const response = await generate({ vatPeriodId: await seed() });

    expect(response.status).toBe(401);
  });

  test("generates the declaration of a VAT period without turnover", async () => {
    const response = await generate({ vatPeriodId: await seed(), user: context.owner });

    expect(response.status).toBe(200);

    const declaration = ApiSchema.VatReports.GenerateVatDeclarationResponseSchema.parse(
      await response.json(),
    );

    expect(declaration.box200).toBe(0n);
    expect(declaration.box500).toBe(0n);
    expect(declaration.box323).toEqual([]);
  });

  test("generates nothing for a user outside the organization", async () => {
    const response = await generate({ vatPeriodId: await seed(), user: context.outsider });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("generates nothing for a VAT period that does not exist", async () => {
    await seed();

    const response = await generate({ vatPeriodId: crypto.randomUUID(), user: context.owner });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an invalid VAT period id", async () => {
    const response = await generate({ vatPeriodId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await generate({
      organizationId: "not-a-uuid",
      vatPeriodId: crypto.randomUUID(),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
