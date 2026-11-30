import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CurrenciesHandlers } from "../../../src/api/resources/_currencies";
import { ResourceTest, type TestUser } from "./_test-utils";

describe("currencies", () => {
  const context = ResourceTest.init({ resource: CurrenciesHandlers });

  const list = ({ sort = "code", user }: { sort?: string; user?: TestUser }): Promise<Response> =>
    context.request({
      path: `/currencies?limit=1000&offset=0&sort=${sort}&direction=asc`,
      user,
    });

  test("answers 401 without a session", async () => {
    const response = await list({});

    expect(response.status).toBe(401);
  });

  test("lists the currencies to any user", async () => {
    const response = await list({ user: context.outsider });

    expect(response.status).toBe(200);

    const { data } = ApiSchema.Currencies.GetCurrenciesResponseSchema.parse(await response.json());

    expect(data.find(({ code }) => code === "CHF")?.decimals).toBe(2);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await list({ sort: "unknown", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 without a list query", async () => {
    const response = await context.request({ path: "/currencies", user: context.owner });

    expect(response.status).toBe(400);
  });
});
