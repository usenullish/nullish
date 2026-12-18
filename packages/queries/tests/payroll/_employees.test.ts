import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { listEmployees } from "../../src";
import { createEmployee, createOrganization, openTestDb, resetDb, seedUser } from "../_test-utils";

const instance = await openTestDb();
const db = instance.connection;

describe("listEmployees", () => {
  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await instance.close();
  });

  test("returns the employees of the ids only", async () => {
    const organizationId = await createOrganization({ db });
    const employeeId = await createEmployee({ db, organizationId });
    const otherEmployeeId = await createEmployee({ db, organizationId });
    await createEmployee({ db, organizationId });

    const employees = await db.transaction((tx) =>
      listEmployees({ tx, employeeIds: [employeeId, otherEmployeeId] }),
    );

    expect(employees.map(({ id }) => id).toSorted()).toEqual(
      [employeeId, otherEmployeeId].toSorted(),
    );
  });

  test("returns nothing for an unknown id", async () => {
    const employees = await db.transaction((tx) =>
      listEmployees({ tx, employeeIds: [crypto.randomUUID()] }),
    );

    expect(employees).toEqual([]);
  });
});
