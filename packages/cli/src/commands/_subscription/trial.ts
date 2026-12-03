import { logHelpSubscriptionTrial } from "../../help/subscription/trial/help";
import { logHelpSubscriptionTrialExtend } from "../../help/subscription/trial/extend.help";
import { logHelpSubscriptionTrialList } from "../../help/subscription/trial/list.help";
import { error } from "../../utils/log";
import { subscriptionTrialExtend } from "./_trial/extend";
import { subscriptionTrialList } from "./_trial/list";

export const subscriptionTrial = async (args?: string[]) => {
  const [, subSubCommand] = args ?? [];

  switch (subSubCommand) {
    case "list":
      await subscriptionTrialList(args);
      break;
    case "extend":
      await subscriptionTrialExtend(args);
      break;

    default:
      error("Unknown subcommand.");
      logHelpSubscriptionTrial();
  }
};

export const helpSubscriptionTrial = (args?: string[]) => {
  const [, subSubCommand] = args ?? [];

  switch (subSubCommand) {
    case "list":
      logHelpSubscriptionTrialList();
      break;
    case "extend":
      logHelpSubscriptionTrialExtend();
      break;

    default:
      logHelpSubscriptionTrial();
  }
};
