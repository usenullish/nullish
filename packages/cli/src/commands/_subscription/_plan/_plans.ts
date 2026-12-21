import { isCancel, select, text } from "@clack/prompts";
import { PlansService, type PlanWithRules } from "@usenullish/nullish-admin/subscription";
import {
  DateStringCodec,
  isEmptyString,
  isNullish,
  type Nullable,
  type Option,
} from "@usenullish/nullish-common";
import type { DbAdminContext } from "@usenullish/nullish-db";
import { SubscriptionProvider } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { cancel, exit } from "../../../utils/exit";

type Plan = Records["Subscription"]["Plans"]["Select"];

export const listPlans = async ({
  dbContext,
}: {
  dbContext: DbAdminContext;
}): Promise<PlanWithRules[]> => {
  const result = await PlansService.create({ db: dbContext.connection }).list();

  if (result.status === "error") {
    exit({
      msg: "Cannot list the plans.",
      err: result.err,
    });
  }

  return result.result;
};

export const planLabel = ({
  id,
  trialDays,
  expiresAt,
  provider,
  planRulesId,
  maxMembers,
  maxEmployees,
}: Plan & Partial<Pick<PlanWithRules, "maxMembers" | "maxEmployees">>): string =>
  `${id} (trial: ${trialDays ?? "none"}, ends: ${expiresAt?.toISOString().slice(0, 10) ?? "never"}, provider: ${provider}${maxMembers === undefined ? "" : `, members: ${maxMembers ?? "unlimited"}`}${maxEmployees === undefined ? "" : `, employees: ${maxEmployees ?? (planRulesId === null ? "unlimited" : "none")}`})`;

export const promptPlanProvider = async (): Promise<Plan["provider"]> => {
  const provider = await select<Plan["provider"]>({
    message: "Who provides this plan?",
    options: Object.values(SubscriptionProvider).map((value) => ({ label: value, value })),
  });

  if (isCancel(provider)) {
    cancel();
  }

  return provider;
};

export const promptPlanMaxEmployees = async ({
  current,
}: {
  current: PlanWithRules["maxEmployees"];
}): Promise<Nullable<number>> => {
  const maxEmployees = await text({
    message: "How many employees can an organization have?",
    initialValue: isNullish(current) ? "" : String(current),
    placeholder: "e.g. 5, empty for no employees",
    validate: (input) =>
      isEmptyString(input) || /^[1-9]\d*$/.test(input ?? "")
        ? undefined
        : "Enter a number of employees, at least 1.",
  });

  if (isCancel(maxEmployees)) {
    cancel();
  }

  return isEmptyString(maxEmployees) ? null : Number(maxEmployees);
};

export const promptPlanExpiresAt = async ({
  message,
}: {
  message: string;
}): Promise<Option<Date>> => {
  const value = await text({
    message,
    placeholder: "YYYY-MM-DD, empty for no end",
    validate: (input) =>
      isEmptyString(input) || DateStringCodec.safeDecode(input ?? "").success
        ? undefined
        : "Enter a date as YYYY-MM-DD.",
  });

  if (isCancel(value)) {
    cancel();
  }

  return isEmptyString(value) ? undefined : DateStringCodec.decode(value);
};
