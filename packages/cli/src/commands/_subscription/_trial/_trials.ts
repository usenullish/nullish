import {
  type SubscriptionTrial,
  SubscriptionTrialsService,
} from "@usenullish/nullish-admin/subscription";
import type { DbAdminContext } from "@usenullish/nullish-db";
import { exit } from "../../../utils/exit";

export const listTrials = async ({
  dbContext,
}: {
  dbContext: DbAdminContext;
}): Promise<SubscriptionTrial[]> => {
  const result = await SubscriptionTrialsService.create({ db: dbContext.connection }).list();

  if (result.status === "error") {
    exit({
      msg: "Cannot list the trials.",
      err: result.err,
    });
  }

  return result.result;
};

export const trialLabel = ({ name, periodEnd }: Pick<SubscriptionTrial, "name" | "periodEnd">) =>
  `${name} (ends: ${periodEnd?.toISOString().slice(0, 10) ?? "—"})`;
