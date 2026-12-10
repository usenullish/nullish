import { describe } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { PositionsHandlers } from "../../../src/api/resources/_employments+positions";
import {
  insertEmployment,
  ResourceTest,
  testCreate,
  testDelete,
  testGet,
  testList,
  testUpdate,
  workingScheduleIdOf,
} from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;

describe("positions", () => {
  const context = ResourceTest.init({ resource: PositionsHandlers });

  const childPath = (employmentId: string): string =>
    `/payroll/employments/${employmentId}/positions`;

  const createEmployee = async (): Promise<string> => {
    const [row] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1990-01-01"),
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

  const workingScheduleId = () =>
    workingScheduleIdOf({ db: context.db, organizationId: context.organizationId });

  const parent = async (): Promise<string> => {
    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2025-01-01"),
      workingScheduleId: await workingScheduleId(),
    });

    await context.db
      .update(positions)
      .set({ endOn: new Date("2025-12-31") })
      .where(eq(positions.employmentId, employmentId));

    return employmentId;
  };

  const seed = async (employmentId: string): Promise<string> => {
    const [row] = await context.db
      .insert(positions)
      .values({
        organizationId: context.organizationId,
        employmentId,
        startOn: new Date("2026-01-01"),
        workingTime: WorkingTime.UNSTEADY,
        workingScheduleId: await workingScheduleId(),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetPositionsResponseSchema: listSchema, GetPositionResponseSchema: schema } =
    ApiSchema.Positions;

  const item = {
    context,
    schema,
    rootPath: "/payroll/positions",
    resourceKey: "position",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "position",
    parent,
    values: async () => ({
      startOn: { __date__: "2026-01-01" },
      workingTime: WorkingTime.STEADY,
      workingScheduleId: await workingScheduleId(),
      activityRate: 80,
    }),
    invalid: { workingTime: "sometimes" },
  });

  testUpdate({ ...item, values: async () => ({ endOn: { __date__: "2026-06-30" } }) });

  testDelete(item);
});
