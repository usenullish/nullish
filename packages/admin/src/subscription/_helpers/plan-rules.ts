import { eq } from "drizzle-orm";
import { assertArrayAtMostOne, assertNonNullish, type Option } from "@usenullish/nullish-common";
import { insertMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";

const planRules = DbSchema.Subscription.PlanRules.PlanRulesSchema;

type PlanRules = Records["Subscription"]["PlanRules"]["Select"];

export const insertPlanRules = async ({
  tx,
  rules,
}: {
  tx: Tx;
  rules: Records["Subscription"]["PlanRules"]["Insert"];
}): Promise<PlanRules> => {
  const [row] = await insertMany({
    tx,
    table: planRules,
    values: rules,
    returningSchema: RecordsSchema.Subscription.PlanRulesSchema.SelectPlanRulesSchema,
  });

  assertNonNullish(row);

  return row;
};

export const updatePlanRules = async ({
  tx,
  planRulesId,
  rules,
}: {
  tx: Tx;
  planRulesId: PlanRules["id"];
  rules: Records["Subscription"]["PlanRules"]["Insert"];
}): Promise<Option<PlanRules>> => {
  const rows = await updateMany({
    tx,
    table: planRules,
    values: rules,
    returningSchema: RecordsSchema.Subscription.PlanRulesSchema.SelectPlanRulesSchema,
    where: eq(planRules.id, planRulesId),
  });

  assertArrayAtMostOne(rows);

  const [row] = rows;
  return row;
};
