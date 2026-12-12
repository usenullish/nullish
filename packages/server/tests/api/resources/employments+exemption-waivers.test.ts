import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  DbSchema,
  ExemptionWaiverType,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { ExemptionWaiversHandlers } from "../../../src/api/resources/_employments+exemption-waivers";
import {
  insertEmployment,
  ResourceTest,
  testCreate,
  testList,
  workingScheduleIdOf,
} from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const waivers = DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema;

describe("exemption waivers", () => {
  const context = ResourceTest.init({ resource: ExemptionWaiversHandlers });

  const childPath = (employmentId: string): string =>
    `/payroll/employments/${employmentId}/exemption-waivers`;

  const createEmployee = async (): Promise<string> => {
    const [row] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1960-01-01"),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const parent = async (): Promise<string> =>
    await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

  const seed = async (employmentId: string): Promise<string> => {
    const [row] = await context.db
      .insert(waivers)
      .values({
        organizationId: context.organizationId,
        employmentId,
        type: ExemptionWaiverType.RETIREE,
        startYear: 2026,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetExemptionWaiversResponseSchema: listSchema,
    CreateExemptionWaiverResponseSchema: schema,
  } = ApiSchema.ExemptionWaivers;

  testList({ context, schema: listSchema, childPath, parent, seed });

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "waiver",
    parent,
    values: async () => ({ type: ExemptionWaiverType.RETIREE, startYear: 2026 }),
    invalid: { type: ExemptionWaiverType.RETIREE, startYear: "2026" },
  });

  describe("update", () => {
    const rootPath = "/payroll/exemption-waivers";

    const readWaiver = async (id: string) => {
      const [row] = await context.db.select().from(waivers).where(eq(waivers.id, id));
      assertNonNullish(row);
      return row;
    };

    test("answers 401 without a session", async () => {
      const id = await seed(await parent());
      const { version } = await readWaiver(id);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        body: { version, endYear: 2028 },
      });

      expect(response.status).toBe(401);
      expect((await readWaiver(id)).endYear).toBeNull();
    });

    test("ends the waiver and bumps its version", async () => {
      const id = await seed(await parent());
      const { version } = await readWaiver(id);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version, endYear: 2028 },
      });

      expect(response.status).toBe(200);

      const { waiver } = ApiSchema.ExemptionWaivers.UpdateExemptionWaiverResponseSchema.parse(
        await response.json(),
      );

      expect(waiver.endYear).toBe(2028);
      expect(waiver.version).toBe(version + 1);
    });

    test("keeps the type", async () => {
      const id = await seed(await parent());
      const { version } = await readWaiver(id);

      await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version, type: ExemptionWaiverType.SMALL_SALARY },
      });

      expect((await readWaiver(id)).type).toBe(ExemptionWaiverType.RETIREE);
    });

    test("refuses a user outside the organization", async () => {
      const id = await seed(await parent());
      const { version } = await readWaiver(id);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.outsider,
        body: { version, endYear: 2028 },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await readWaiver(id)).endYear).toBeNull();
    });
  });

  describe("delete", () => {
    const rootPath = "/payroll/exemption-waivers";

    const exists = async (id: string): Promise<boolean> => {
      const rows = await context.db
        .select({ id: waivers.id })
        .from(waivers)
        .where(eq(waivers.id, id));
      return rows.length > 0;
    };

    test("answers 401 without a session", async () => {
      const id = await seed(await parent());

      const response = await context.request({ path: `${rootPath}/${id}`, method: "DELETE" });

      expect(response.status).toBe(401);
      expect(await exists(id)).toBe(true);
    });

    test("deletes the item", async () => {
      const id = await seed(await parent());

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(204);
      expect(await exists(id)).toBe(false);
    });

    test("answers 404 to a user outside the organization", async () => {
      const id = await seed(await parent());

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.outsider,
      });

      expect(response.status).toBe(404);
      expect(await exists(id)).toBe(true);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });
});
