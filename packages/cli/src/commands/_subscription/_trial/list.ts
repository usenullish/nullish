import { withDbContext } from "../../../db";
import { listTrials } from "./_trials";

export const subscriptionTrialList = async (_args?: string[]) => {
  await withDbContext(async (dbContext) => {
    const trials = await listTrials({ dbContext });

    console.table(trials);
  });
};
