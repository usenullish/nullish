import { intro, isCancel, log, note, select, text } from "@clack/prompts";
import { SubscriptionTrialsService } from "@usenullish/nullish-admin/subscription";
import { DateStringCodec, isArrayAtLeastOne, isNullish } from "@usenullish/nullish-common";
import { withDbContext } from "../../../db";
import { lime } from "../../../utils/colors";
import { cancel, exit } from "../../../utils/exit";
import { listTrials, trialLabel } from "./_trials";

const promptTrialEnd = async (): Promise<Date> => {
  const value = await text({
    message: "Until when should the trial run?",
    placeholder: "YYYY-MM-DD",
    validate: (input) =>
      DateStringCodec.safeDecode(input ?? "").success ? undefined : "Enter a date as YYYY-MM-DD.",
  });

  if (isCancel(value)) {
    cancel();
  }

  return DateStringCodec.decode(value);
};

export const subscriptionTrialExtend = async (_args?: string[]) => {
  console.log();
  intro(lime("nullish"));

  await withDbContext(async (dbContext) => {
    const trials = await listTrials({ dbContext });

    if (!isArrayAtLeastOne(trials)) {
      log.info("There is no running trial.");
      return;
    }

    const trial = await select({
      message: "Which trial should be extended?",
      options: trials.map((trial) => ({ label: trialLabel(trial), value: trial })),
    });

    if (isCancel(trial)) {
      cancel();
    }

    const { subscriptionId, name } = trial;

    const periodEnd = await promptTrialEnd();

    const result = await SubscriptionTrialsService.create({
      db: dbContext.connection,
    }).extendTrialEnd({ subscriptionId, periodEnd });

    if (result.status === "error") {
      exit({
        msg: `Cannot extend the trial of ${name}.`,
        err: result.err,
      });
    }

    if (isNullish(result.result)) {
      exit({
        msg: "The trial was not extended. The date must be later than its current end, and the trial still running.",
      });
    }

    note(trialLabel({ name, periodEnd: result.result.periodEnd }), "Trial extended.");
  });
};
