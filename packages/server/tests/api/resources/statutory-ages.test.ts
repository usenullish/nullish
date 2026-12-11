import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { LegalSex } from "@usenullish/nullish-schema/db";
import { StatutoryAgesHandlers } from "../../../src/api/resources/_statutory-ages";
import { ResourceTest, type TestUser } from "./_test-utils";

describe("statutory ages", () => {
  const context = ResourceTest.init({ resource: StatutoryAgesHandlers });

  const list = ({
    sort = "startOn",
    user,
  }: {
    sort?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/statutory-ages?limit=100&offset=0&sort=${sort}&direction=asc`,
      user,
    });

  test("answers 401 without a session", async () => {
    const response = await list({});

    expect(response.status).toBe(401);
  });

  test("lists the statutory ages to any user", async () => {
    const response = await list({ user: context.outsider });

    expect(response.status).toBe(200);

    const { data } = ApiSchema.StatutoryAges.GetStatutoryAgesResponseSchema.parse(
      await response.json(),
    );

    expect(data).toHaveLength(6);
    expect(data).toContainEqual(
      expect.objectContaining({
        legalSex: LegalSex.FEMALE,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-12-31"),
        contributionStartAgeMonths: 204,
        retirementAgeMonths: 774,
      }),
    );
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await list({ sort: "unknown", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 without a list query", async () => {
    const response = await context.request({
      path: "/payroll/statutory-ages",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
