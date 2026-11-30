import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { isNullish } from "@usenullish/nullish-common";
import { UserAssistant } from "../../../src/api/resources/_user+assistant";
import { ResourceTest, type TestUser } from "./_test-utils";

const LLM_ENV = {
  NULLISH_LLM_URL: "https://llm.test",
  NULLISH_LLM_CHAT_MODEL: "test-model",
  NULLISH_LLM_API_KEY: "test-key",
};

describe("user assistant", () => {
  const context = ResourceTest.init({ resource: UserAssistant });

  const initialEnv = Object.keys(LLM_ENV).map((key) => ({ key, value: process.env[key] }));

  const get = ({ user }: { user?: TestUser }): Promise<Response> =>
    context.request({ path: "/user/assistant", user });

  const assistantOf = async (response: Response) =>
    ApiSchema.Assistant.GetAssistantResponseSchema.parse(await response.json()).assistant;

  beforeEach(() => {
    Object.assign(process.env, LLM_ENV);
  });

  afterEach(() => {
    initialEnv.forEach(({ key, value }) => {
      if (isNullish(value)) {
        delete process.env[key];
        return;
      }

      process.env[key] = value;
    });
  });

  test("answers 401 without a session", async () => {
    const response = await get({});

    expect(response.status).toBe(401);
  });

  test("returns the model of the assistant", async () => {
    const response = await get({ user: context.owner });

    expect(response.status).toBe(200);
    expect(await assistantOf(response)).toEqual({ models: [{ model: "test-model" }] });
  });

  test("returns no model when the assistant is not enabled", async () => {
    delete process.env.NULLISH_LLM_API_KEY;

    const response = await get({ user: context.owner });

    expect(response.status).toBe(200);
    expect(await assistantOf(response)).toEqual({ models: null });
  });
});
