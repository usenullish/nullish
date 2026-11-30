import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { UserReportsLlmUsage } from "../../../src/api/resources/_user+reports+llm-usage";
import { ResourceTest, type TestUser } from "./_test-utils";

const llmUsages = DbSchema.Metering.LlmUsages.LlmUsagesSchema;

describe("user LLM usage report", () => {
  const context = ResourceTest.init({ resource: UserReportsLlmUsage });

  const get = ({ user }: { user?: TestUser }): Promise<Response> =>
    context.request({ path: "/user/reports/llm-usage", user });

  const usageOf = async (response: Response) => {
    expect(response.status).toBe(200);

    return ApiSchema.LlmUsage.GetLlmUsageResponseSchema.parse(await response.json()).llmUsage;
  };

  const insertUsage = ({ model, loggedAt }: { model: string; loggedAt?: Date }) =>
    context.db.insert(llmUsages).values({
      userId: context.owner.id,
      model,
      inputTokens: 100n,
      outputTokens: 10n,
      loggedAt,
    });

  test("answers 401 without a session", async () => {
    const response = await get({});

    expect(response.status).toBe(401);
  });

  test("returns the usage of the user this month", async () => {
    await insertUsage({ model: "usage-current" });

    const usage = await usageOf(await get({ user: context.owner }));

    expect(usage).toContainEqual({
      model: "usage-current",
      inputTokens: 100n,
      outputTokens: 10n,
    });
  });

  test("leaves out the usage of the previous months", async () => {
    await insertUsage({ model: "usage-previous", loggedAt: new Date("2026-01-01") });

    const usage = await usageOf(await get({ user: context.owner }));

    expect(usage.map(({ model }) => model)).not.toContain("usage-previous");
  });

  test("leaves out the usage of another user", async () => {
    await insertUsage({ model: "usage-owner" });

    const usage = await usageOf(await get({ user: context.outsider }));

    expect(usage.map(({ model }) => model)).not.toContain("usage-owner");
  });
});
