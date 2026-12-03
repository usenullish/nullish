import { cyan, lime, magenta, yellow } from "../../../utils/colors";
import {
  OPTION_HELP,
  SUBSCRIPTION_TRIAL_DESCRIPTION,
  SUBSCRIPTION_TRIAL_EXTEND_DESCRIPTION,
  SUBSCRIPTION_TRIAL_LIST_DESCRIPTION,
  TITLE_AND_VERSION,
} from "../../../_constants";
import { log } from "../../../utils/log";

const usage = `Usage: ${lime("nullish")} ${cyan("subscription")} ${cyan("trial")} ${magenta("<subcommand>")} ${yellow("[options]")}

Commands:
  ${cyan("list")}                ${SUBSCRIPTION_TRIAL_LIST_DESCRIPTION}
  ${cyan("extend")}              ${SUBSCRIPTION_TRIAL_EXTEND_DESCRIPTION}

Options:
  ${OPTION_HELP}
`;

const help = `${TITLE_AND_VERSION}

${SUBSCRIPTION_TRIAL_DESCRIPTION}

${usage}
`;

export const logHelpSubscriptionTrial = () => log(help);
