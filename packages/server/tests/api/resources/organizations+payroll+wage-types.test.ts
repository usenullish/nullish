import { describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  AccountType,
  DbSchema,
  WageRecurrence,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { WageTypesHandlers } from "../../../src/api/resources/_organizations+payroll+wage-types";
import { ResourceTest, testDelete, testGet, testUpdate } from "./_test-utils";
import { leafAccountId } from "../../../../engine/tests/_test-utils";

const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("organization payroll wage types", () => {
  const context = ResourceTest.init({ resource: WageTypesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/wage-types`;

  let codes = 9000;
  const nextCode = (): string => `${++codes}`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(wageTypes)
      .values({
        organizationId,
        code: nextCode(),
        kind: WageTypeKind.EARNING,
        accountId: await leafAccountId(context.db, organizationId, AccountType.EXPENSE),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetWageTypeResponseSchema: schema, CreateWageTypeResponseSchema: createSchema } =
    ApiSchema.WageTypes;

  const item = {
    context,
    schema,
    rootPath: "/payroll/wage-types",
    resourceKey: "wageType",
    seed,
  };

  const values = async () => ({
    code: nextCode(),
    name: "Night bonus",
    kind: WageTypeKind.EARNING,
    inGrossSalary: true,
    accountId: await leafAccountId(context.db, context.organizationId, AccountType.EXPENSE),
    contributions: [WageTypeContribution.SOCIAL_SECURITY, WageTypeContribution.ACCIDENT_INSURANCE],
    recurrences: [WageRecurrence.MONTHLY, WageRecurrence.ONE_TIME],
  });

  const create = async ({
    body,
    user = context.owner,
  }: {
    body: Record<string, unknown>;
    user?: typeof context.owner;
  }) =>
    await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user,
      body,
    });

  describe("create", () => {
    test("answers 401 without a session", async () => {
      const response = await context.request({
        path: childPath(context.organizationId),
        method: "POST",
        body: await values(),
      });

      expect(response.status).toBe(401);
    });

    test("creates the wage type with its contributions", async () => {
      const body = await values();

      const response = await create({ body });

      expect(response.status).toBe(201);

      const { wageType } = createSchema.parse(await response.json());

      expect(wageType).toMatchObject(body);

      const found = await context.request({
        path: `/payroll/wage-types/${wageType.id}`,
        user: context.owner,
      });

      expect(found.status).toBe(200);
      const foundWageType = schema.parse(await found.json()).wageType;
      expect(foundWageType?.contributions).toEqual(body.contributions);
      expect(foundWageType?.recurrences).toEqual(body.recurrences);
    });

    test("answers 400 for invalid values", async () => {
      const response = await create({
        body: { ...(await values()), contributions: ["unknown"] },
      });

      expect(response.status).toBe(400);
    });

    test("answers 400 without recurrences", async () => {
      const response = await create({
        body: { ...(await values()), recurrences: [] },
      });

      expect(response.status).toBe(400);
    });

    test("creates nothing for a user outside the organization", async () => {
      const body = await values();

      const response = await create({ body, user: context.outsider });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();

      const rows = await context.db
        .select()
        .from(wageTypes)
        .where(
          and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, body.code)),
        );

      expect(rows).toEqual([]);
    });
  });

  testGet(item);

  testUpdate({ ...item, values: async () => ({ name: "Shift bonus" }) });

  testDelete(item);

  test("replaces the contributions on update", async () => {
    const created = await create({ body: await values() });

    const { wageType } = createSchema.parse(await created.json());

    const response = await context.request({
      path: `/payroll/wage-types/${wageType.id}`,
      method: "PATCH",
      user: context.owner,
      body: {
        version: wageType.version,
        contributions: [WageTypeContribution.SICKNESS_INSURANCE],
      },
    });

    expect(response.status).toBe(200);
    expect(createSchema.parse(await response.json()).wageType.contributions).toEqual([
      WageTypeContribution.SICKNESS_INSURANCE,
    ]);
  });

  test("replaces the recurrences on update", async () => {
    const created = await create({ body: await values() });

    const { wageType } = createSchema.parse(await created.json());

    const response = await context.request({
      path: `/payroll/wage-types/${wageType.id}`,
      method: "PATCH",
      user: context.owner,
      body: {
        version: wageType.version,
        recurrences: [WageRecurrence.YEARLY],
      },
    });

    expect(response.status).toBe(200);
    expect(createSchema.parse(await response.json()).wageType.recurrences).toEqual([
      WageRecurrence.YEARLY,
    ]);
  });

  test("refuses to delete a system wage type", async () => {
    const [row] = await context.db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, "5010")));
    assertNonNullish(row);

    const response = await context.request({
      path: `/payroll/wage-types/${row.id}`,
      method: "DELETE",
      user: context.owner,
    });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();

    const found = await context.request({
      path: `/payroll/wage-types/${row.id}`,
      user: context.owner,
    });

    expect(found.status).toBe(200);
  });
});
