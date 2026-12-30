import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PeriodStatus } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createOrganization,
  createPeriod,
  periods,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_new_period_is_open", () => {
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

  test("rejects creating a closed period", async () => {
    const error = await createPeriod(db, organizationId, {
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-01-31"),
      status: PeriodStatus.CLOSED,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("New periods must be created with status open");
  });

  test("allows creating a period with the default open status", async () => {
    const periodId = await createPeriod(db, organizationId, {
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-01-31"),
    });

    const [row] = await db.select().from(periods).where(eq(periods.id, periodId));

    expect(row?.status).toBe(PeriodStatus.OPEN);
  });
});
