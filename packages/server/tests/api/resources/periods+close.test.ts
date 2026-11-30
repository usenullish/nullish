import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { type Option } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { DbSchema, PeriodCloseMode, PeriodStatus } from "@usenullish/nullish-schema/db";
import { PeriodsCloseHandlers } from "../../../src/api/resources/_periods+close";
import { createPeriod, ResourceTest, type TestUser } from "./_test-utils";

const periods = DbSchema.Ledger.Periods.PeriodsSchema;

describe("period close", () => {
  const context = ResourceTest.init({ resource: PeriodsCloseHandlers });

  const seed = (): Promise<string> =>
    createPeriod({ db: context.db, organizationId: context.organizationId });

  const close = ({
    periodId,
    mode = PeriodCloseMode.STATUS_ONLY,
    user,
  }: {
    periodId: string;
    mode?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/accounting/periods/${periodId}/close`,
      method: "POST",
      user,
      body: { mode },
    });

  const periodStatus = async (periodId: string): Promise<Option<string>> => {
    const [row] = await context.db.select().from(periods).where(eq(periods.id, periodId));
    return row?.status;
  };

  test("answers 401 without a session", async () => {
    const response = await close({ periodId: await seed() });

    expect(response.status).toBe(401);
  });

  test("closes a period with the status only mode", async () => {
    const periodId = await seed();

    const response = await close({ periodId, user: context.owner });

    expect(response.status).toBe(200);

    const { period } = ApiSchema.PeriodsClose.ClosePeriodResponseSchema.parse(
      await response.json(),
    );

    expect(period.id).toBe(periodId);
    expect(period.status).toBe(PeriodStatus.CLOSED);
    expect(await periodStatus(periodId)).toBe(PeriodStatus.CLOSED);
  });

  test("answers 422 for closing entries without a next period", async () => {
    const periodId = await seed();

    const response = await close({
      periodId,
      mode: PeriodCloseMode.CLOSING_ENTRIES,
      user: context.owner,
    });

    expect(response.status).toBe(422);

    const { code } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await periodStatus(periodId)).toBe(PeriodStatus.OPEN);
  });

  test("answers 422 for a period that is already closed", async () => {
    const periodId = await seed();
    await close({ periodId, user: context.owner });

    const response = await close({ periodId, user: context.owner });

    expect(response.status).toBe(422);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("keeps the period open for a user outside the organization", async () => {
    const periodId = await seed();

    const response = await close({ periodId, user: context.outsider });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
    expect(await periodStatus(periodId)).toBe(PeriodStatus.OPEN);
  });

  test("answers 400 for an unknown mode", async () => {
    const response = await close({
      periodId: await seed(),
      mode: "unknown",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid period id", async () => {
    const response = await close({ periodId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
