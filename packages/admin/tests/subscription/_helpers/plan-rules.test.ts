import { afterAll, describe, expect, test } from "bun:test";
import { inArray } from "drizzle-orm";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { insertPlanRules, updatePlanRules } from "../../../src/subscription/_helpers/plan-rules";
import { openTestDb } from "../../_test-utils";

const planRules = DbSchema.Subscription.PlanRules.PlanRulesSchema;

const instance = await openTestDb();
const db = instance.connection;

const insertedIds: string[] = [];

afterAll(async () => {
  await db.delete(planRules).where(inArray(planRules.id, insertedIds));
  await instance.close();
});

describe("insertPlanRules", () => {
  test("inserts the rules and returns them", async () => {
    const rules = await db.transaction((tx) => insertPlanRules({ tx, rules: { maxMembers: 3 } }));

    insertedIds.push(rules.id);

    expect(rules.maxMembers).toBe(3);
  });

  test("throws for rules without any member allowed", async () => {
    await expect(
      db.transaction((tx) => insertPlanRules({ tx, rules: { maxMembers: 0 } })),
    ).rejects.toThrow();
  });
});

describe("updatePlanRules", () => {
  test("updates the rules and returns them", async () => {
    const { id } = await db.transaction((tx) => insertPlanRules({ tx, rules: { maxMembers: 3 } }));

    insertedIds.push(id);

    const rules = await db.transaction((tx) =>
      updatePlanRules({ tx, planRulesId: id, rules: { maxMembers: 4, maxEmployees: 5 } }),
    );

    expect(rules).toEqual({ id, maxMembers: 4, maxEmployees: 5 });
  });

  test("returns nothing for unknown rules", async () => {
    const rules = await db.transaction((tx) =>
      updatePlanRules({ tx, planRulesId: crypto.randomUUID(), rules: { maxMembers: 4 } }),
    );

    expect(rules).toBeUndefined();
  });

  test("throws for rules without any member allowed", async () => {
    const { id } = await db.transaction((tx) => insertPlanRules({ tx, rules: { maxMembers: 3 } }));

    insertedIds.push(id);

    await expect(
      db.transaction((tx) => updatePlanRules({ tx, planRulesId: id, rules: { maxMembers: 0 } })),
    ).rejects.toThrow();
  });
});
