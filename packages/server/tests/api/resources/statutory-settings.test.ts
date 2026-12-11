import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { StatutorySettingsHandlers } from "../../../src/api/resources/_statutory-settings";
import { ResourceTest, type TestUser } from "./_test-utils";

describe("statutory settings", () => {
  const context = ResourceTest.init({ resource: StatutorySettingsHandlers });

  const list = ({
    sort = "startOn",
    user,
  }: {
    sort?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/statutory-settings?limit=100&offset=0&sort=${sort}&direction=asc`,
      user,
    });

  test("answers 401 without a session", async () => {
    const response = await list({});

    expect(response.status).toBe(401);
  });

  test("lists the statutory settings to any user", async () => {
    const response = await list({ user: context.outsider });

    expect(response.status).toBe(200);

    const { data } = ApiSchema.StatutorySettings.GetStatutorySettingsResponseSchema.parse(
      await response.json(),
    );

    expect(data).toMatchObject([
      {
        startOn: new Date("2024-01-01"),
        endOn: null,
        retirementAge: 65,
        contributionStartAge: 17,
      },
    ]);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await list({ sort: "unknown", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 without a list query", async () => {
    const response = await context.request({
      path: "/payroll/statutory-settings",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
