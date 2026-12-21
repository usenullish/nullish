import { intro, isCancel, log, note, select, text } from "@clack/prompts";
import { PlansService, type PlanWithRules } from "@usenullish/nullish-admin/subscription";
import { isArrayAtLeastOne, isNullish, nonNullish } from "@usenullish/nullish-common";
import { withDbContext } from "../../../db";
import { lime } from "../../../utils/colors";
import { cancel, exit } from "../../../utils/exit";
import { listPlans, planLabel, promptPlanMaxEmployees } from "./_plans";

const promptPlanMaxMembers = async ({
  current,
}: {
  current: PlanWithRules["maxMembers"];
}): Promise<number> => {
  const maxMembers = await text({
    message: "How many members can an organization have?",
    initialValue: isNullish(current) ? "" : String(current),
    validate: (input) =>
      /^[1-9]\d*$/.test(input ?? "") ? undefined : "Enter a number of members, at least 1.",
  });

  if (isCancel(maxMembers)) {
    cancel();
  }

  return Number(maxMembers);
};

export const subscriptionPlanUpdate = async (_args?: string[]) => {
  console.log();
  intro(lime("nullish"));

  await withDbContext(async (dbContext) => {
    const plans = (await listPlans({ dbContext })).filter(({ planRulesId }) =>
      nonNullish(planRulesId),
    );

    if (!isArrayAtLeastOne(plans)) {
      log.info("There is no plan with limits.");
      return;
    }

    const planId = await select({
      message: "Which plan should be updated?",
      options: plans.map((plan) => ({ label: planLabel(plan), value: plan.id })),
    });

    if (isCancel(planId)) {
      cancel();
    }

    const plan = plans.find(({ id }) => id === planId);

    if (isNullish(plan) || isNullish(plan.planRulesId)) {
      exit({ msg: `The plan ${planId} was not found.` });
    }

    const maxMembers = await promptPlanMaxMembers({ current: plan.maxMembers });

    const maxEmployees = await promptPlanMaxEmployees({ current: plan.maxEmployees });

    const result = await PlansService.create({ db: dbContext.connection }).updateRules({
      planRulesId: plan.planRulesId,
      rules: { maxMembers, maxEmployees },
    });

    if (result.status === "error") {
      exit({
        msg: `Cannot update the plan ${planId}.`,
        err: result.err,
      });
    }

    if (isNullish(result.result)) {
      exit({ msg: `The plan ${planId} was not found.` });
    }

    note(planLabel({ ...plan, maxMembers, maxEmployees }), "Plan updated.");
  });
};
