import { logHelpSubscription } from "../help/subscription/help";
import { logHelpSubscriptionBootstrap } from "../help/subscription/bootstrap.help";
import { error } from "../utils/log";
import { subscriptionBootstrap } from "./_subscription/bootstrap";
import {
  helpSubscriptionCustomProduct,
  subscriptionCustomProduct,
} from "./_subscription/custom-product";
import {
  helpSubscriptionExternalProduct,
  subscriptionExternalProduct,
} from "./_subscription/external-product";
import { helpSubscriptionPlan, subscriptionPlan } from "./_subscription/plan";
import { helpSubscriptionSettings, subscriptionSettings } from "./_subscription/settings";
import { helpSubscriptionTaxRate, subscriptionTaxRate } from "./_subscription/tax-rate";
import { helpSubscriptionTrial, subscriptionTrial } from "./_subscription/trial";

export const subscription = async (args?: string[]) => {
  const [subCommand] = args ?? [];

  switch (subCommand) {
    case "bootstrap":
      await subscriptionBootstrap(args);
      break;
    case "custom-product":
      await subscriptionCustomProduct(args);
      break;
    case "external-product":
      await subscriptionExternalProduct(args);
      break;
    case "plan":
      await subscriptionPlan(args);
      break;
    case "settings":
      await subscriptionSettings(args);
      break;
    case "tax-rate":
      await subscriptionTaxRate(args);
      break;
    case "trial":
      await subscriptionTrial(args);
      break;

    default:
      error("Unknown subcommand.");
      logHelpSubscription();
  }
};

export const helpSubscription = (args?: string[]) => {
  const [subCommand] = args ?? [];

  switch (subCommand) {
    case "bootstrap":
      logHelpSubscriptionBootstrap();
      break;
    case "custom-product":
      helpSubscriptionCustomProduct(args);
      break;
    case "external-product":
      helpSubscriptionExternalProduct(args);
      break;
    case "plan":
      helpSubscriptionPlan(args);
      break;
    case "settings":
      helpSubscriptionSettings(args);
      break;
    case "tax-rate":
      helpSubscriptionTaxRate(args);
      break;
    case "trial":
      helpSubscriptionTrial(args);
      break;

    default:
      logHelpSubscription();
  }
};
