import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { listEmployments } from "../../src";
import {
  createEmployee,
  createEmployment,
  createOrganization,
  openTestDb,
  resetDb,
  seedUser,
} from "../_test-utils";

const instance = await openTestDb();
const db = instance.connection;

describe("listEmployments", () => {
  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await instance.close();
  });

  test("returns only the employments of the ids", async () => {
    const organizationId = await createOrganization({ db });
    const employeeId = await createEmployee({ db, organizationId });
    const otherEmployeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({ db, organizationId, employeeId });
    await createEmployment({ db, organizationId, employeeId: otherEmployeeId });

    const employments = await db.transaction((tx) =>
      listEmployments({ tx, employmentIds: [employmentId] }),
    );

    expect(employments.map(({ id, employeeId }) => ({ id, employeeId }))).toEqual([
      { id: employmentId, employeeId },
    ]);
  });

  test("returns nothing for an unknown id", async () => {
    const employments = await db.transaction((tx) =>
      listEmployments({ tx, employmentIds: [crypto.randomUUID()] }),
    );

    expect(employments).toEqual([]);
  });
});
